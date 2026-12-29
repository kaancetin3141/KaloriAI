import { expect, test } from "bun:test";
import { existsSync } from "fs";
import { LESSONS, LESSON_SOURCES, nextLesson, parseLessons } from "./lessons";

test("dersler tam: çizim, iki dil, geçerli cevap ve kaynak", () => {
  expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
  for (const l of LESSONS) {
    expect(existsSync(`public/art/ders/${l.art}.webp`)).toBe(true);
    expect(l.cards.length).toBeGreaterThan(1);
    expect(l.quiz.options[l.quiz.answer]).toBeDefined();
    if (l.source) expect(LESSON_SOURCES[l.source].url).toStartWith("https://");
    const texts = [l.title, ...l.cards.flatMap((c) => [c.title, c.text]), l.quiz.q, l.quiz.why, ...l.quiz.options];
    for (const t of texts) expect(t.tr.length > 0 && t.en.length > 0).toBe(true);
  }
});

const none = { avgFiber: null, avgProtein: null, proteinTarget: 100 };

test("sıradaki ders kişinin kayıtlarına göre seçilir", () => {
  expect(nextLesson([], none)?.id).toBe("denge");
  expect(nextLesson(["denge"], none)?.id).toBe("tabak");
  expect(nextLesson(["denge"], { ...none, avgFiber: 10 })?.id).toBe("lif");
  expect(nextLesson(["denge"], { ...none, avgProtein: 50 })?.id).toBe("protein");
  expect(nextLesson(["denge"], { ...none, diet: "vegan" })?.id).toBe("demir");
  expect(nextLesson(LESSONS.map((l) => l.id), none)).toBeNull();
});

test("tanınmayan ve yinelenen kimlikler atılır", () => {
  expect(parseLessons("lif,lif,yok,,su")).toEqual(["lif", "su"]);
  expect(parseLessons(null)).toEqual([]);
});
