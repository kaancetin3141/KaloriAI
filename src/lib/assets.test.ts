import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "fs";
import { join } from "path";
import { LIBRARY_RECIPES } from "./recipe-library";
import { RECIPE_PHOTOS } from "./recipe-photos";

test("her tarifin iki boyutta fotoğrafı ve kaynak kaydı var", () => {
  for (const { id } of LIBRARY_RECIPES) {
    expect(existsSync(join("public/recipes", `${id}.webp`))).toBe(true);
    expect(existsSync(join("public/recipes", `${id}-s.webp`))).toBe(true);
    expect(RECIPE_PHOTOS[id]?.author).toBeTruthy();
    expect(RECIPE_PHOTOS[id]?.source).toStartWith("https://");
  }
  expect(Object.keys(RECIPE_PHOTOS).length).toBe(LIBRARY_RECIPES.length);
});

test("arayüzde emoji yok", () => {
  const emoji = /[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u2B50\u2B55\u23E9-\u23FF\u231A\u231B]/u;
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.(tsx?|css|html)$/.test(e.name) ? [join(dir, e.name)] : []));
  const bad = [...files("src"), "public/offline.html", "public/sw.js", "README.md"].filter((f) => emoji.test(readFileSync(f, "utf8")));
  expect(bad).toEqual([]);
});
