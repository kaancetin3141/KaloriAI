import { afterAll, beforeEach, expect, mock, test } from "bun:test";

mock.module("@/lib/auth", () => ({
  ApiError: class ApiError extends Error {
    constructor(code: string, public status: number) {
      super(code);
    }
  },
}));

// Z.ai yerine yerel sunucu: istek gerçekten ağdan geçer
let requests: { path: string; auth: string | null; body: Record<string, unknown> }[] = [];
let answers: Response[] = [];
const server = Bun.serve({
  port: 0,
  async fetch(req) {
    requests.push({ path: new URL(req.url).pathname, auth: req.headers.get("authorization"), body: await req.json() });
    return answers.shift() ?? Response.json({ choices: [{ message: { content: " merhaba " } }] });
  },
});
afterAll(() => server.stop(true));

const { aiChat } = await import("./ai-chat");
const msg = [{ role: "user" as const, content: "selam" }];
const fail = (status: number, code: string) => Response.json({ error: { code, message: "x" } }, { status });
const errorOf = (p: Promise<unknown>) => p.then(() => null, (e: Error & { status: number }) => [e.message, e.status]);

beforeEach(() => {
  requests = [];
  answers = [];
  process.env.ZAI_API_KEY = "anahtar";
  process.env.ZAI_BASE_URL = `http://127.0.0.1:${server.port}/api/paas/v4`;
  process.env.ZAI_RETRY_MS = "1";
});

test("metin isteği ücretsiz metin modeline, anahtarla gider", async () => {
  expect(await aiChat(msg)).toBe("merhaba");
  expect(requests[0].path).toBe("/api/paas/v4/chat/completions");
  expect(requests[0].auth).toBe("Bearer anahtar");
  expect(requests[0].body).toMatchObject({ model: "glm-4.7-flash", messages: msg, thinking: { type: "disabled" } });
});

test("görsel içeren istek ücretsiz görsel modeline gider", async () => {
  await aiChat([{ role: "user", content: [{ type: "image_url", image_url: { url: "data:image/jpeg;base64,AA" } }] }]);
  expect(requests[0].body.model).toBe("glm-4.6v-flash");
});

test("anahtar yoksa istek atılmaz, neden bellidir", async () => {
  delete process.env.ZAI_API_KEY;
  expect(await errorOf(aiChat(msg))).toEqual(["AI_NOT_CONFIGURED", 503]);
  expect(requests).toHaveLength(0);
});

const models = () => requests.map((r) => r.body.model);

test("yoğunlukta beklemeden sıradaki ücretsiz modele geçer", async () => {
  answers = [fail(429, "1305")];
  expect(await aiChat(msg)).toBe("merhaba");
  expect(models()).toEqual(["glm-4.7-flash", "glm-4.5-flash"]);
});

test("bütün modeller yoğunsa baştan dener", async () => {
  answers = [fail(429, "1305"), fail(429, "1302"), fail(429, "1305")];
  expect(await aiChat(msg)).toBe("merhaba");
  expect(models()).toEqual(["glm-4.7-flash", "glm-4.5-flash", "glm-4.6v-flash", "glm-4.7-flash"]);
});

test("yoğunluk sürerse AI_BUSY döner", async () => {
  answers = Array.from({ length: 20 }, () => fail(429, "1302"));
  expect(await errorOf(aiChat(msg))).toEqual(["AI_BUSY", 503]);
  expect(requests).toHaveLength(9);
});

test("sınırı dolan ya da kaldırılan model bir daha denenmez", async () => {
  answers = [fail(429, "1308"), fail(400, "1211"), fail(429, "1305"), fail(429, "1305")];
  expect(await aiChat(msg)).toBe("merhaba");
  expect(models()).toEqual(["glm-4.7-flash", "glm-4.5-flash", "glm-4.6v-flash", "glm-4.6v-flash", "glm-4.6v-flash"]);
});

test("model listesi .env ile değişir", async () => {
  process.env.ZAI_TEXT_MODEL = "a, b";
  answers = [fail(429, "1305")];
  await aiChat(msg);
  delete process.env.ZAI_TEXT_MODEL;
  expect(models()).toEqual(["a", "b"]);
});

test("geçersiz anahtar AI_FAILED döner, boş yanıt da", async () => {
  answers = [fail(401, "1000")];
  expect(await errorOf(aiChat(msg))).toEqual(["AI_FAILED", 502]);
  expect(requests).toHaveLength(1);
  answers = [Response.json({ choices: [] })];
  expect(await errorOf(aiChat(msg))).toEqual(["AI_FAILED", 502]);
});
