import { LOCALES } from "./locales";
import { areas, catalogs } from "./messages";

type Entry = string | { one: string; other: string };
const texts = (e: Entry): string[] => (typeof e === "string" ? [e] : [e.one, e.other]);
const placeholders = (e: Entry): string[] =>
  [...new Set(texts(e).flatMap((s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1])))].sort();
const shape = (e: Entry) => (typeof e === "string" ? "text" : "count");

const others = LOCALES.filter((l) => l.code !== "en").map((l) => l.code);
const en = catalogs.en as Record<string, Entry>;

describe("message catalogs", () => {
  it.each(Object.entries(areas))("area %s: every language has exactly the English keys", (_name, area) => {
    const keys = Object.keys(area.en).sort();
    for (const code of others) expect(Object.keys(area[code]).sort()).toEqual(keys);
  });

  it.each(others)("%s has exactly the English keys overall", (code) => {
    expect(Object.keys(catalogs[code]).sort()).toEqual(Object.keys(en).sort());
  });

  it.each(Object.keys(areas))("area %s keeps its keys under its own prefix and never repeats a key", (name) => {
    const all = Object.entries(areas).flatMap(([n, a]) => Object.keys(a.en).map((k) => [n, k] as const));
    for (const key of Object.keys((areas as Record<string, { en: object }>)[name].en)) expect(key.startsWith(`${name}.`)).toBe(true);
    expect(new Set(all.map(([, k]) => k)).size).toBe(all.length);
  });

  it.each(others)("%s keeps the same placeholders and plural shape as English", (code) => {
    const cat = catalogs[code] as Record<string, Entry>;
    const bad: string[] = [];
    for (const [key, value] of Object.entries(en)) {
      const mine = cat[key];
      if (!mine || shape(mine) !== shape(value) || placeholders(mine).join() !== placeholders(value).join()) bad.push(key);
      for (const s of mine ? texts(mine) : []) if (s.trim() === "") bad.push(`${key} (empty)`);
    }
    expect(bad).toEqual([]);
  });

  it("every plural's \"other\" form shows the {count}", () => {
    for (const code of ["en", ...others] as const) {
      for (const [key, v] of Object.entries(catalogs[code] as Record<string, Entry>)) {
        if (typeof v !== "string") expect([key, v.other.includes("{count}")]).toEqual([key, true]);
      }
    }
  });
});

describe("registration", () => {
  it("registers every message file in the catalog index", () => {
    const fs = jest.requireActual<{ readdirSync(path: string): string[] }>("fs");
    const files = fs
      .readdirSync("src/i18n/messages")
      .filter((f: string) => f.endsWith(".ts") && f !== "index.ts")
      .map((f: string) => f.replace(".ts", ""));
    expect(Object.keys(areas).sort()).toEqual(files.sort());
  });
});
