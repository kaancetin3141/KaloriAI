import { beforeEach, expect, mock, setSystemTime, test } from "bun:test";

// Gerçek bildirim gitmez: veritabanı ve web-push burada taklit edilir.
interface Row {
  id: string;
  userId: string;
  type: string;
  time: string;
  enabled: boolean;
  lastSentDate: string | null;
  updatedAt: Date;
  user: { locale: string; unitSystem: string };
}
let rows: Row[] = [];
let logs: { date: string; items: { kcal: number }[] }[] = [];
let measurements: { weightKg: number }[] = [];
const user = { locale: "tr", unitSystem: "metric" };
const row = (type: string, time: string, extra: Partial<Row> = {}): Row => ({
  id: type,
  userId: "u1",
  type,
  time,
  enabled: true,
  lastSentDate: null,
  updatedAt: new Date("2026-06-01T00:00:00Z"),
  user,
  ...extra,
});
const endpoint = { id: "e1", userId: "u1", endpoint: "https://push.example/1", p256dh: "p", auth: "a" };
const send = mock(async (..._args: unknown[]) => {});

mock.module("web-push", () => ({ default: { setVapidDetails: () => {}, sendNotification: send } }));
mock.module("@/lib/auth", () => ({
  requireUser: async () => ({ id: "u1" }),
  ApiError: class extends Error {},
  errorResponse: (e: unknown) => {
    throw e;
  },
}));
mock.module("@/lib/db", () => ({
  db: {
    pushEndpoint: { findMany: async () => [endpoint], delete: async () => {} },
    reminder: {
      findMany: async () => rows.filter((r) => r.enabled).map((r) => ({ ...r })),
      findFirst: async ({ where }: { where: { type: string } }) => rows.find((r) => r.type === where.type) ?? null,
      update: async ({ where, data }: { where: { id: string }; data: Partial<Row> }) =>
        Object.assign(rows.find((r) => r.id === where.id)!, data),
      createMany: async ({ data }: { data: { type: string; time: string }[] }) => {
        for (const d of data) rows.push(row(d.type, d.time, { updatedAt: new Date() }));
      },
    },
    user: {
      // Sorgunun koşulu taklit edilir: açık hatırlatıcısı olan ve bu türü hiç kurulmamış kullanıcı
      findMany: async ({ where }: { where: { reminders: { none: { type: string } } } }) =>
        rows.some((r) => r.enabled) && !rows.some((r) => r.type === where.reminders.none.type) ? [{ id: "u1" }] : [],
    },
    mealLog: {
      count: async ({ where }: { where: { date: string } }) => logs.filter((l) => l.date === where.date).length,
      findMany: async ({ where }: { where: { date: { gte: string; lte: string } } }) =>
        logs.filter((l) => l.date >= where.date.gte && l.date <= where.date.lte),
    },
    targets: { findUnique: async () => ({ calories: 2000 }) },
    bodyMeasurement: { findMany: async () => measurements },
  },
}));

process.env.VAPID_PUBLIC_KEY = "pub";
process.env.VAPID_PRIVATE_KEY = "priv";
const { runReminderScan } = await import("./scheduler");
const { POST } = await import("../app/api/reminders/route");

/** Türkiye saati (UTC+3) */
const at = (hhmm: string) => setSystemTime(new Date(`2026-06-15T${hhmm}:00+03:00`));
const saveTime = (time: string) =>
  POST(new Request("http://x/api/reminders", { method: "POST", body: JSON.stringify({ type: "lunch", time, enabled: true }) }));

beforeEach(() => {
  send.mockClear();
  send.mockImplementation(async () => {});
  // Yeni türler kapalı satır olarak durur ki eski testler yalnız öğleni görsün
  rows = [row("lunch", "12:30"), row("evening", "20:30", { enabled: false }), row("weekly", "10:00", { enabled: false })];
  logs = [];
  measurements = [];
});

test("saati gelen hatırlatıcı günde bir kez gider, geçmiş saatler topluca gitmez", async () => {
  at("12:31");
  await runReminderScan();
  await runReminderScan();
  expect(send).toHaveBeenCalledTimes(1);
  rows[0].lastSentDate = null;
  at("15:00");
  await runReminderScan();
  expect(send).toHaveBeenCalledTimes(1);
});

test("aynı gün ileri alınan hatırlatıcı yeni saatinde yeniden gider", async () => {
  at("12:30");
  await runReminderScan();
  await saveTime("14:00");
  at("14:00");
  await runReminderScan();
  expect(send).toHaveBeenCalledTimes(2);
});

test("saat değişmeden kaydetmek bugünkü bildirimi tekrarlatmaz", async () => {
  at("12:30");
  await runReminderScan();
  await saveTime("12:30");
  await runReminderScan();
  expect(send).toHaveBeenCalledTimes(1);
});

test("aynı anda iki tarama tek bildirim gönderir", async () => {
  at("12:30");
  send.mockImplementation(() => new Promise((r) => setTimeout(r, 20)));
  await Promise.all([runReminderScan(), runReminderScan()]);
  expect(send).toHaveBeenCalledTimes(1);
});

test("sessiz saatlerde bildirim gitmez", async () => {
  for (const time of ["06:59", "22:00"]) {
    rows[0].time = time;
    at(time);
    await runReminderScan();
  }
  expect(send).not.toHaveBeenCalled();
});

test("07:30 kahvaltı hatırlatıcısı gider", async () => {
  rows = [row("breakfast", "07:30"), ...rows.slice(1)];
  at("07:30");
  await runReminderScan();
  expect(send).toHaveBeenCalledTimes(1);
});

test("gönderim hatası günlüğe yazılır ve hatırlatıcı gönderilmiş sayılmaz", async () => {
  at("12:30");
  send.mockImplementation(async () => {
    throw Object.assign(new Error("hata"), { statusCode: 403, body: "BadJwtToken" });
  });
  const log = console.error;
  const spy = mock((..._a: unknown[]) => {});
  console.error = spy;
  await runReminderScan();
  console.error = log;
  expect(spy).toHaveBeenCalledTimes(1);
  expect(rows[0].lastSentDate).toBeNull();
});

const payload = (call = 0) => JSON.parse(send.mock.calls[call][1] as string) as { title: string; body: string };

test("akşam hatırlatması yalnız kayıtsız günde gider", async () => {
  rows = [row("evening", "20:30"), row("weekly", "10:00", { enabled: false })];
  logs = [{ date: "2026-06-15", items: [{ kcal: 500 }] }];
  at("20:30");
  await runReminderScan();
  expect(send).not.toHaveBeenCalled();
  logs = [{ date: "2026-06-14", items: [{ kcal: 500 }] }];
  await runReminderScan();
  await runReminderScan();
  expect(send).toHaveBeenCalledTimes(1);
});

test("haftalık özet pazartesi, biten haftanın verisiyle gider", async () => {
  rows = [row("weekly", "10:00"), row("evening", "20:30", { enabled: false })];
  logs = [
    { date: "2026-06-07", items: [{ kcal: 9000 }] }, // önceki hafta
    { date: "2026-06-08", items: [{ kcal: 1000 }, { kcal: 900 }] },
    { date: "2026-06-14", items: [{ kcal: 2100 }] },
    { date: "2026-06-15", items: [{ kcal: 9000 }] }, // bugün
  ];
  at("10:00"); // 15 Haziran 2026 pazartesi
  await runReminderScan();
  await runReminderScan();
  expect(send).toHaveBeenCalledTimes(1);
  expect(payload().body).toStartWith("2 gün kayıt girdin. Günlük ortalaman 2.000 kcal");
});

test("haftalık özet başka gün ya da kayıtsız haftada gitmez", async () => {
  rows = [row("weekly", "10:00"), row("evening", "20:30", { enabled: false })];
  at("10:00");
  await runReminderScan();
  logs = [{ date: "2026-06-14", items: [{ kcal: 2100 }] }];
  setSystemTime(new Date("2026-06-16T10:00:00+03:00"));
  await runReminderScan();
  expect(send).not.toHaveBeenCalled();
});

test("bildirimi açık kullanıcıya iki yeni hatırlatıcı bir kez kurulur, kapatılan geri açılmaz", async () => {
  rows = [row("lunch", "12:30")];
  at("06:00"); // sessiz saatte de kurulur, Profil'de hemen görünsün
  await runReminderScan();
  expect(rows.map((r) => [r.type, r.time, r.enabled])).toEqual([
    ["lunch", "12:30", true],
    ["evening", "20:30", true],
    ["weekly", "10:00", true],
  ]);
  rows[1].enabled = false;
  await runReminderScan();
  expect(rows).toHaveLength(3);
  expect(rows[1].enabled).toBe(false);
});

test("bütün hatırlatıcılarını kapatan kullanıcıya yenisi kurulmaz", async () => {
  rows = [row("lunch", "12:30", { enabled: false })];
  at("12:00");
  await runReminderScan();
  expect(rows).toHaveLength(1);
});
