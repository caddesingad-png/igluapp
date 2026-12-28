import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";
import en from "@/i18n/en";

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return /i18n|test$|integrations/.test(p) ? [] : files(p);
    return /\.tsx?$/.test(f) ? [p] : [];
  });

const STR = String.raw`"((?:[^"\\]|\\.)*)"`;
const PATTERNS = [
  [String.raw`\bt\(\s*${STR}`, 1], [String.raw`\btn\([^"]*?${STR},\s*${STR}`, 2],
  [String.raw`\bt\([^"()]*\?\s*${STR}\s*:\s*${STR}`, 2], [String.raw`errorMessage\([^"()]*,\s*${STR}`, 1],
] as const;

describe("tradução", () => {
  it("todo texto do app tem versão em inglês", () => {
    const missing = new Set<string>();
    for (const f of files("src")) {
      const src = readFileSync(f, "utf8");
      for (const [re, n] of PATTERNS)
        for (const m of src.matchAll(new RegExp(re, "g")))
          for (let i = 1; i <= n; i++) {
            const key = JSON.parse(`"${m[i]}"`);
            if (/[a-zà-ú]{2}/i.test(key) && !(key in en)) missing.add(`${f}: ${key}`);
          }
    }
    expect([...missing]).toEqual([]);
  });

  it("as variáveis são as mesmas nos dois idiomas", () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    expect(Object.entries(en).filter(([k, v]) => vars(k) !== vars(v))).toEqual([]);
  });
});
