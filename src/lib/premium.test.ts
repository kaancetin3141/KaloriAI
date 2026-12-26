import { expect, test } from "bun:test";
import { adaptiveTdee } from "./calculations";
import { isPremium } from "./premium";
import { aiTextAllowed } from "./rate-limit";

const now = new Date("2026-06-15T12:00:00Z");
const day = (n: number) => new Date(now.getTime() + n * 864e5);
const sub = (o: object) => ({ tier: "premium", trialEndsAt: null, renewsAt: null, cancelledAt: null, ...o });

test("biten denemeden sonra abone olan premium olur", () => {
  expect(isPremium(sub({ trialEndsAt: day(-10), renewsAt: day(30) }), now)).toBe(true);
});
test("iptal dönem sonuna kadar premium bırakır", () => {
  expect(isPremium(sub({ renewsAt: day(5), cancelledAt: day(-1) }), now)).toBe(true);
  expect(isPremium(sub({ renewsAt: day(-1), cancelledAt: day(-5) }), now)).toBe(false);
});
test("dönemi veya denemesi biten premium değildir", () => {
  expect(isPremium(sub({ renewsAt: day(-1) }), now)).toBe(false);
  expect(isPremium(sub({ trialEndsAt: day(-1) }), now)).toBe(false);
});
test("tarihsiz eski premium iptal edilene kadar sürer", () => {
  expect(isPremium(sub({}), now)).toBe(true);
  expect(isPremium(sub({ cancelledAt: day(-1) }), now)).toBe(false);
});

test("haftalık tartı günlük sanılmaz", () => {
  // haftada 0,5 kg kayıp, günde 2000 kcal: harcama 2000 + 0,5*7700/7 = 2550
  const weights = ["2026-06-01", "2026-06-08", "2026-06-15", "2026-06-22"].map((date, i) => ({
    date,
    weightKg: 80 - i * 0.5,
  }));
  expect(adaptiveTdee({ dailyIntake: Array(28).fill(2000), weights, previousTdee: null }).tdee).toBe(2550);
});

test("AI tavanı kullanıcı başına uygulanır", () => {
  const user = { id: "u1", email: "a@example.com" };
  for (let i = 0; i < 60; i++) expect(aiTextAllowed(user)).toBe(true);
  expect(aiTextAllowed(user)).toBe(false);
  expect(aiTextAllowed({ id: "u2", email: "b@example.com" })).toBe(true);
});
