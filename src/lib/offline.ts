"use client";

/**
 * İnternetsiz kullanım. İki parça:
 *  - Okuma: başarılı GET yanıtları telefonda saklanır, bağlantı yokken onlar gösterilir.
 *  - Yazma: yemek, su, antrenman ve ölçüm kayıtları sırada bekler, bağlantı gelince gönderilir.
 * Her kayıt üretildiği anda bir kimlik alır; sunucu aynı kimliği ikinci kez işlemez.
 */
import { create } from "zustand";
import { itemPatch } from "@/lib/calculations";
import { compareFoods, matchesFood } from "@/lib/food-match";
import { appToday } from "@/lib/tz";
import type { DiaryResponse, FoodItem, LogItem, MealLog } from "@/lib/types";

export interface QueuedOp {
  id: string;
  /** Kaydı yapan hesap; başka hesap açıkken gönderilmez */
  uid: string;
  path: string;
  body: Record<string, unknown> & { date: string };
  at: number;
  /** Sunucu kaydı kabul etmedi (yeniden denenmez, kullanıcı görür ve siler) */
  failed?: string;
}

const QUEUE_KEY = "kaloriai_queue";
const DATA_CACHE = "kaloriai-data";
const MAX_CACHED = 120;
const PENDING = "pending:";

/** Yalnız ekleme yapan ve tekrar gönderilmesi güvenli uçlar */
const QUEUEABLE = new Set(["/api/diary", "/api/water", "/api/workouts", "/api/workouts/session", "/api/measurements", "/api/lessons"]);
const NOT_CACHED = ["/api/ai/", "/api/export", "/api/push", "/api/health", "/api/files", "/api/foods/search", "/api/foods/barcode"];

export const isQueueable = (method: string, path: string) => method === "POST" && QUEUEABLE.has(path);
export const isCacheable = (method: string, path: string) =>
  method === "GET" && path.startsWith("/api/") && !NOT_CACHED.some((p) => path.startsWith(p));

function readQueue(): QueuedOp[] {
  if (typeof window === "undefined") return [];
  try {
    const v = JSON.parse(window.localStorage.getItem(QUEUE_KEY) || "[]") as unknown;
    return Array.isArray(v) ? (v as QueuedOp[]) : [];
  } catch {
    return [];
  }
}

interface OfflineState {
  offline: boolean;
  uid: string | null;
  queue: QueuedOp[];
}

export const useOffline = create<OfflineState>(() => ({
  offline: typeof navigator !== "undefined" && navigator.onLine === false,
  uid: null,
  queue: readQueue(),
}));

export function setOffline(offline: boolean): void {
  if (useOffline.getState().offline !== offline) useOffline.setState({ offline });
}

/** Depolama doluysa hata fırlatır: kaydedilemeyen yemek "kaydedildi" görünmesin */
function writeQueue(change: (q: QueuedOp[]) => QueuedOp[]): void {
  // Diğer sekmenin eklediklerini ezmemek için her seferinde depodan okunur
  const queue = change(readQueue());
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  useOffline.setState({ queue });
}

export const pendingOps = (s: OfflineState) => s.queue.filter((o) => o.uid === s.uid);

export function newOpId(): string | undefined {
  // randomUUID yalnız https ve localhost'ta var
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : undefined;
}

export function enqueue(id: string, path: string, body: unknown): boolean {
  const { uid } = useOffline.getState();
  if (!uid) return false;
  // Gün kayıt anında sabitlenir: ertesi gün gönderilen kayıt dünün defterine gitmeli
  const b = { ...(body as Record<string, unknown>) };
  const op: QueuedOp = { id, uid, path, body: { ...b, date: (b.date as string) || appToday() }, at: Date.now() };
  writeQueue((q) => [...q, op]);
  return true;
}

export function removeOp(id: string): void {
  writeQueue((q) => q.filter((o) => o.id !== id));
}

/* ---------- Okuma önbelleği ---------- */

const openCache = async (): Promise<Cache | null> => {
  try {
    return typeof caches === "undefined" ? null : await caches.open(DATA_CACHE);
  } catch {
    return null;
  }
};

export async function saveResponse(path: string, data: unknown): Promise<void> {
  try {
    const c = await openCache();
    if (!c) return;
    await c.put(path, new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } }));
    const keys = await c.keys();
    // Yeniden yazılan anahtar sona geçer; baştakiler en uzun süredir yenilenmeyenlerdir
    for (const k of keys.slice(0, Math.max(0, keys.length - MAX_CACHED))) await c.delete(k);
  } catch {
    /* depolama dolu ya da kapalı: internetsiz okuma çalışmaz, uygulama etkilenmez */
  }
}

/** Oturum kapanınca ya da hesap değişince: sağlık verisi telefonda kalmasın */
export async function clearSavedResponses(): Promise<void> {
  try {
    if (typeof caches !== "undefined") await caches.delete(DATA_CACHE);
  } catch {
    /* yok say */
  }
}

/** Hesap silinince sıradaki kayıtlar da silinir */
export function clearQueueOf(uid: string): void {
  writeQueue((q) => q.filter((o) => o.uid !== uid));
}

/** Bağlantı yokken GET yanıtı; bulunamazsa undefined */
export async function savedResponse(path: string): Promise<unknown> {
  const c = await openCache();
  if (!c) return undefined;
  const get = async (p: string) => (await c.match(p))?.json();
  const url = new URL(path, "http://x");

  if (url.pathname === "/api/foods/search" || url.pathname === "/api/foods/barcode") {
    const list = ((await get("/api/foods/offline")) as { foods: FoodItem[] } | undefined)?.foods;
    if (!list) return undefined;
    const code = url.searchParams.get("code");
    if (code) {
      const food = list.find((f) => f.barcode === code);
      return food && { food, source: "local" };
    }
    const q = url.searchParams.get("q") ?? "";
    return { foods: list.filter((f) => matchesFood(f, q)).sort(compareFoods(q)).slice(0, 20), source: "local" };
  }

  const hit = await get(path);
  if (hit !== undefined) return hit;

  // Gece yarısından sonra internetsiz açılış: yeni günün defteri hiç indirilmemiştir.
  // Geçmiş günler için boş defter uydurulmaz.
  const date = url.pathname === "/api/diary" ? url.searchParams.get("date") : null;
  if (date && date >= appToday()) {
    const last = (await c.keys()).map((r) => new URL(r.url)).filter((u) => u.pathname === "/api/diary").sort((a, b) => a.search.localeCompare(b.search)).pop();
    const prev = last && ((await get(last.pathname + last.search)) as DiaryResponse | undefined);
    return prev && emptyDay(prev, date);
  }
  return undefined;
}

export function emptyDay(prev: DiaryResponse, date: string): DiaryResponse {
  return {
    ...prev,
    date,
    logs: [],
    totals: { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0, satFat: 0 },
    plantGrams: 0,
    burned: 0,
    addedBurned: 0,
    waterMl: 0,
    workouts: [],
  };
}

/* ---------- Bekleyen kayıtları göster ve düzenle ---------- */

export const isPendingItem = (id: string) => id.startsWith(PENDING);

export function opItems(op: QueuedOp): LogItem[] {
  const b = op.body as { quickAddKcal?: number; name?: string; items?: Partial<LogItem>[] };
  const items: Partial<LogItem>[] = b.quickAddKcal
    ? [{ name: b.name ?? "Hızlı ekleme", grams: 0, kcal: b.quickAddKcal, source: "quick_add" }]
    : (b.items ?? []);
  return items.map((it, i) => ({
    source: "manual",
    name: "",
    grams: 0,
    kcal: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0,
    ...it,
    id: `${PENDING}${op.id}:${i}`,
  }));
}

/** Defter yanıtına henüz gönderilmemiş yemek ve suyu ekler */
export function withPending(day: DiaryResponse, ops: QueuedOp[]): DiaryResponse {
  const known = new Set(day.logs.map((l) => l.id));
  // Yanıtı kaybolmuş ama sunucuya ulaşmış kayıt iki kez sayılmasın
  const mine = ops.filter((o) => o.body.date === day.date && !o.failed && !known.has(o.id));
  const logs: MealLog[] = mine
    .filter((o) => o.path === "/api/diary")
    .map((o) => ({
      id: o.id,
      date: day.date,
      mealType: String(o.body.mealType),
      isTemplate: false,
      items: opItems(o),
      createdAt: new Date(o.at).toISOString(),
    }));
  const water = mine.filter((o) => o.path === "/api/water").reduce((a, o) => a + Number(o.body.deltaMl), 0);
  const lessons = ops.filter((o) => o.path === "/api/lessons" && !o.failed).map((o) => o.body.id);
  if (lessons.length > 0 && day.profile) {
    day = { ...day, profile: { ...day.profile, lessonsDone: [day.profile.lessonsDone, ...lessons].join(",") } };
  }
  if (logs.length === 0 && water === 0) return day;
  const totals = { ...day.totals };
  for (const it of logs.flatMap((l) => l.items)) {
    for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += it[k] ?? 0;
  }
  for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] = Math.round(totals[k]);
  return { ...day, logs: [...day.logs, ...logs], totals, waterMl: Math.max(0, day.waterMl + water) };
}

/** Bekleyen kaydın bir satırını siler (patch yok) ya da değiştirir. Kayıt artık sırada değilse false. */
export function editPending(itemId: string, patch?: Partial<LogItem>): boolean {
  const [opId, idx] = itemId.slice(PENDING.length).split(":");
  const op = readQueue().find((o) => o.id === opId);
  if (!op) return false;
  const next = applyEdit(op, Number(idx), patch);
  writeQueue((q) => q.flatMap((o) => (o.id !== opId ? [o] : next ? [next] : [])));
  return true;
}

export function applyEdit(op: QueuedOp, idx: number, patch?: Partial<LogItem>): QueuedOp | null {
  if (op.body.quickAddKcal != null) {
    return patch ? { ...op, body: { ...op.body, quickAddKcal: patch.kcal ?? op.body.quickAddKcal } } : null;
  }
  const items = (op.body.items as LogItem[]).flatMap((it, i) => (i !== idx ? [it] : patch ? [{ ...it, ...itemPatch(it, patch) }] : []));
  return items.length > 0 ? { ...op, body: { ...op.body, items } } : null;
}

/* ---------- Gönderim ---------- */

let flushing = false;

/** Bekleyenleri sırayla gönderir; gönderilen kayıt sayısını döndürür */
export async function flushQueue(): Promise<number> {
  if (flushing) return 0;
  flushing = true;
  let sent = 0;
  try {
    const tried = new Set<string>();
    for (;;) {
      const op = pendingOps(useOffline.getState()).find((o) => !o.failed && !tried.has(o.id));
      if (!op) break;
      tried.add(op.id);
      let res: Response;
      try {
        res = await fetch(op.path, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Idempotency-Key": op.id },
          body: JSON.stringify(op.body),
          signal: AbortSignal.timeout(20_000),
        });
      } catch {
        setOffline(true);
        break;
      }
      if (res.ok) {
        removeOp(op.id);
        sent++;
        setOffline(false);
        continue;
      }
      // Oturum bitti, sınır aşıldı ya da sunucu yeniden başlıyor: kayıt sırada kalır
      if (res.status === 401 || res.status === 429 || (res.status >= 502 && res.status <= 504)) break;
      if (res.status < 500) {
        const code = ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? `HTTP_${res.status}`;
        writeQueue((q) => q.map((o) => (o.id === op.id ? { ...o, failed: code } : o)));
      }
    }
  } finally {
    flushing = false;
  }
  return sent;
}
