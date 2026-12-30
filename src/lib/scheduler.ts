import { db } from "@/lib/db";
import { sendPushToUser, getVapidPublicKey } from "@/lib/push";
import { isQuietMinute, minuteOfTime } from "@/lib/quiet-hours";
import { addDaysIso } from "@/lib/tz";
import { weekSummaryBody } from "@/lib/week-summary";

/**
 * Server-side reminder scheduler.
 *
 * Reminders fire push notifications even when the app is closed. A lightweight
 * in-process loop scans every minute for due reminders; /api/push/cron can also
 * trigger the same scan externally (host cron / uptime pinger).
 *
 * Timezone: reminder times are user-local HH:mm. All users share the app's
 * primary timezone (APP_TZ env, default Europe/Istanbul — product default
 * locale is Turkish). Documented as a known simplification.
 */

const APP_TZ = process.env.APP_TZ ?? "Europe/Istanbul";
/** Grace window in minutes: güncelleme/yeniden başlatma sırasında saati geçen hatırlatıcı da gönderilsin */
const GRACE_MIN = 20;

/**
 * Quiet hours 22:00–07:00 in APP_TZ (Europe/Istanbul — product default locale is
 * Turkish). Push notifications are never sent inside this night window; reminders
 * due during it are skipped for that day (same policy as the client-side notifier).
 * The rule itself lives in quiet-hours.ts.
 */

interface TzNow {
  date: string; // YYYY-MM-DD
  hhmm: string; // HH:mm
  minuteOfDay: number;
}

function tzNow(): TzNow {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(new Date()).map((p) => [p.type, p.value]));
  const hour = parts.hour === "24" ? "00" : parts.hour; // some ICU builds emit 24 for midnight
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const hhmm = `${hour}:${parts.minute}`;
  return { date, hhmm, minuteOfDay: Number(hour) * 60 + Number(parts.minute) };
}

interface ReminderMeta {
  title: string;
  body: string;
}

/** Localized push payload per reminder type (kept self-contained — server-side strings) */
function reminderPayload(type: string, locale: string): ReminderMeta {
  const tr = locale !== "en";
  switch (type) {
    case "breakfast":
      return tr
        ? { title: "Kahvaltı vakti", body: "Güne iyi başla — kahvaltını fotoğrafla, gerisini KaloriAI halleder." }
        : { title: "Breakfast time", body: "Start strong — snap a photo of your breakfast and let KaloriAI do the rest." };
    case "lunch":
      return tr
        ? { title: "Öğle yemeği vakti", body: "Öğle yemeğini kaydetmeyi unutma — bir fotoğraf yeterli." }
        : { title: "Lunch time", body: "Don't forget to log lunch — one photo is enough." };
    case "dinner":
      return tr
        ? { title: "Akşam yemeği vakti", body: "Günü eksiksiz kapat: akşam yemeğini kaydet." }
        : { title: "Dinner time", body: "Close the day right: log your dinner." };
    case "water":
      return tr
        ? { title: "Su içme zamanı", body: "Küçük yudumlar büyük fark yaratır — bir bardak su iç." }
        : { title: "Hydration check", body: "Small sips make a big difference — have a glass of water." };
    case "weigh_in":
      return tr
        ? { title: "Tartı zamanı", body: "Sabah tartısı en doğru veridir — kilonu kaydet." }
        : { title: "Weigh-in time", body: "Morning weigh-ins are the most reliable — log your weight." };
    case "workout":
      return tr
        ? { title: "Antrenman vakti", body: "Hareket zamanı — antrenmanını kaydet, yakılan kalorileri gör." }
        : { title: "Workout time", body: "Time to move — log your workout and see calories burned." };
    case "evening":
      return tr
        ? { title: "Bugün kayıt yok", body: "Bugün hiç öğün kaydetmedin. Aklındakileri şimdi ekle, serin bozulmasın." }
        : { title: "Nothing logged today", body: "You haven't logged a meal today. Add what you remember and keep your streak." };
    default:
      return tr
        ? { title: "KaloriAI hatırlatması", body: "Planına sadık kal — bugünkü kaydını yap." }
        : { title: "KaloriAI reminder", body: "Stay on track — make today's entry." };
  }
}

/**
 * Kullanıcı seçmeden kurulan hatırlatıcılar. Bildirimi açık ve en az bir hatırlatıcısı
 * çalışan herkese bir kez eklenir; Profil'den kapatılınca satır durur, geri açılmaz.
 */
const AUTO_REMINDERS = [
  { type: "evening", time: "20:30" },
  { type: "weekly", time: "10:00" },
];

async function addAutoReminders(): Promise<void> {
  for (const r of AUTO_REMINDERS) {
    const users = await db.user.findMany({
      where: { pushEndpoints: { some: {} }, reminders: { some: { enabled: true }, none: { type: r.type } } },
      select: { id: true },
    });
    if (users.length > 0) await db.reminder.createMany({ data: users.map((u) => ({ userId: u.id, ...r })) });
  }
}

/** Gönderilecek metin; bugün gönderilecek bir şey yoksa null */
async function messageFor(
  r: { userId: string; type: string; user: { locale: string; unitSystem: string } },
  today: string
): Promise<ReminderMeta | null> {
  const meals = { userId: r.userId, isTemplate: false, deletedAt: null };
  if (r.type === "evening") {
    const logged = await db.mealLog.count({ where: { ...meals, date: today } });
    return logged > 0 ? null : reminderPayload(r.type, r.user.locale);
  }
  if (r.type === "weekly") {
    if (new Date(`${today}T00:00:00Z`).getUTCDay() !== 1) return null; // yalnız pazartesi
    const date = { gte: addDaysIso(today, -7), lte: addDaysIso(today, -1) };
    const [logs, targets, measurements] = await Promise.all([
      db.mealLog.findMany({ where: { ...meals, date }, select: { date: true, items: { select: { kcal: true } } } }),
      db.targets.findUnique({ where: { userId: r.userId }, select: { calories: true } }),
      db.bodyMeasurement.findMany({
        where: { userId: r.userId, date, weightKg: { not: null } },
        orderBy: { date: "asc" },
        select: { weightKg: true },
      }),
    ]);
    const byDay = new Map<string, number>();
    for (const l of logs) byDay.set(l.date, (byDay.get(l.date) ?? 0) + l.items.reduce((a, i) => a + i.kcal, 0));
    const body = weekSummaryBody(
      {
        dayKcal: [...byDay.values()],
        target: targets?.calories ?? null,
        weights: measurements.map((m) => m.weightKg!),
        unitSystem: r.user.unitSystem,
      },
      r.user.locale
    );
    return body ? { title: r.user.locale === "en" ? "Your week in review" : "Haftalık özetin", body } : null;
  }
  return reminderPayload(r.type, r.user.locale);
}

export interface ScanResult {
  tz: string;
  now: string;
  date: string;
  checked: number;
  sent: number;
  marked: number;
  pruned: number;
}

/**
 * Scan all enabled reminders that belong to users with at least one push
 * endpoint; send and mark those due within the grace window (deduped per day).
 *
 * A scan that is still running is shared, not repeated: a second one (next tick or
 * /api/push/cron) would not see lastSentDate yet and would notify the user twice.
 */
export function runReminderScan(): Promise<ScanResult> {
  globalThis.__kaloriaiScan ??= scanReminders().finally(() => {
    globalThis.__kaloriaiScan = undefined;
  });
  return globalThis.__kaloriaiScan;
}

async function scanReminders(): Promise<ScanResult> {
  const now = tzNow();
  await addAutoReminders().catch((err) => console.error("[scheduler] yeni hatırlatıcılar kurulamadı:", err));
  // Quiet hours (22:00–07:00 APP_TZ): skip the whole scan — nothing is due-safe
  // to send at night, and lastSentDate stays untouched so nothing is lost.
  if (isQuietMinute(now.minuteOfDay)) {
    return { tz: APP_TZ, now: now.hhmm, date: now.date, checked: 0, sent: 0, marked: 0, pruned: 0 };
  }
  const reminders = await db.reminder.findMany({
    where: { enabled: true, user: { pushEndpoints: { some: {} } } },
    select: {
      id: true,
      userId: true,
      type: true,
      time: true,
      lastSentDate: true,
      updatedAt: true,
      user: { select: { locale: true, unitSystem: true } },
    },
  });

  let sent = 0;
  let marked = 0;
  let pruned = 0;

  for (const r of reminders) {
    if (r.lastSentDate === now.date) continue;
    const min = minuteOfTime(r.time);
    const delta = now.minuteOfDay - min;
    // due = within [now-GRACE, now]; a small negative delta tolerates clock jitter
    if (delta < 0 || delta > GRACE_MIN) continue;
    // Saati az önce geçmişe ayarlanan hatırlatıcı hemen çalmasın
    if (delta > 3 && Date.now() - r.updatedAt.getTime() < delta * 60_000) continue;
    // Bir kullanıcının verisi okunamazsa diğerlerinin hatırlatıcısı kaybolmasın
    const meta = await messageFor(r, now.date).catch((err) => {
      console.error(`[scheduler] ${r.type} hazırlanamadı:`, err);
      return null;
    });
    if (!meta) continue;
    const res = await sendPushToUser(r.userId, { title: meta.title, body: meta.body, tag: `reminder-${r.type}`, url: "/", icon: `/notif/${r.type}.png` });
    sent += res.sent;
    pruned += res.pruned;
    // Yalnız gerçekten gönderildiğinde "bugün gönderildi" işaretle: VAPID anahtarı
    // yokken ya da geçici ağ hatasında gönderim 0 kalır — hat gibi işaretlenirse
    // hatırlatma gün boyu kaybolur. sent=0'da işaretlenmez, bir sonraki tur yeniden dener.
    if (res.sent > 0) {
      await db.reminder
        .update({ where: { id: r.id }, data: { lastSentDate: now.date } })
        .catch(() => {});
      marked += 1;
    }
  }

  return { tz: APP_TZ, now: now.hhmm, date: now.date, checked: reminders.length, sent, marked, pruned };
}

/* ------------------------------ lifecycle ------------------------------ */

const INTERVAL_MS = 60_000;

declare global {
  var __kaloriaiScheduler: { timer: ReturnType<typeof setInterval>; lastScan?: ScanResult } | undefined;
  var __kaloriaiScan: Promise<ScanResult> | undefined;
}

/** Start the in-process scan loop exactly once (idempotent across HMR) */
export function startScheduler(): void {
  if (globalThis.__kaloriaiScheduler) return;
  const scan = () =>
    void runReminderScan()
      .then((res) => {
        if (globalThis.__kaloriaiScheduler) globalThis.__kaloriaiScheduler.lastScan = res;
      })
      .catch((err) => console.error("[scheduler] tarama başarısız:", err));
  const timer = setInterval(scan, INTERVAL_MS);
  timer.unref?.();
  globalThis.__kaloriaiScheduler = { timer };
  scan();
}

export async function schedulerStatus(): Promise<{
  running: boolean;
  tz: string;
  /** VAPID anahtarları sunucuda tanımlı mı? false ise push HİÇ gönderilemez. */
  pushConfigured: boolean;
  lastScan?: ScanResult;
}> {
  const state = globalThis.__kaloriaiScheduler;
  return {
    running: Boolean(state),
    tz: APP_TZ,
    pushConfigured: Boolean(await getVapidPublicKey()),
    lastScan: state?.lastScan,
  };
}
