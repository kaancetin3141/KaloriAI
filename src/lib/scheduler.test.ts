import { beforeEach, expect, mock, setSystemTime, test } from "bun:test";

// Gerçek bildirim gitmez: veritabanı ve web-push burada taklit edilir.
interface Row {
  id: string;
  userId: string;
  type: string;
  time: string;
  enabled: boolean;
  lastSentDate: string | null;
  user: { locale: string };
}
let rows: Row[] = [];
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
    },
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
  rows = [{ id: "r1", userId: "u1", type: "lunch", time: "12:30", enabled: true, lastSentDate: null, user: { locale: "tr" } }];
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
  rows[0].time = "07:30";
  at("07:30");
  await runReminderScan();
  expect(send).not.toHaveBeenCalled();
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
