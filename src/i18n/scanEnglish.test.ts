/* eslint-disable @typescript-eslint/no-require-imports */
declare const process: { cwd(): string };
const fs = require("fs") as { mkdtempSync(p: string): string; writeFileSync(f: string, s: string): void };
const os = require("os") as { tmpdir(): string };
const path = require("path") as { join(...p: string[]): string };
const { scan } = require("../../scripts/scan-english.cjs") as { scan: (file: string) => { line: number; text: string }[] };

function hitsFor(code: string, name = "sample.tsx"): { line: number; text: string }[] {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "scan-"));
  const file = path.join(dir, name);
  fs.writeFileSync(file, code);
  return scan(file);
}

describe("scan-english", () => {
  it("finds a phrase literal", () => {
    expect(hitsFor('export const a = "Open the job now";\n')).toHaveLength(1);
  });
  it("ignores a literal on a line with i18n-ok", () => {
    expect(hitsFor('export const a = "Open the job now"; // i18n-ok\n')).toHaveLength(0);
  });
  it("ignores a literal on the line after an i18n-ok comment", () => {
    expect(hitsFor('// i18n-ok\nexport const a = "Open the job now";\n')).toHaveLength(0);
  });
  it("does not let i18n-ok reach two lines down", () => {
    expect(hitsFor('// i18n-ok\n\nexport const a = "Open the job now";\n')).toHaveLength(1);
  });
  it("catches a single capitalised word in a text property", () => {
    expect(hitsFor('export const a = { label: "Pending" };\n')).toHaveLength(1);
    expect(hitsFor('export const a = { message: "Failed" };\n')).toHaveLength(1);
  });
  it("catches return of a single capitalised word", () => {
    expect(hitsFor('export function f() { return "Pending"; }\n', "f.ts")).toHaveLength(1);
  });
  it("leaves identifiers and other properties alone", () => {
    expect(hitsFor('export const a = { id: "Pending", label: "pending" };\n')).toHaveLength(0);
  });
  it("honours i18n-ok for single words", () => {
    expect(hitsFor('export const a = { label: "Pending" }; // i18n-ok\n')).toHaveLength(0);
  });
});
