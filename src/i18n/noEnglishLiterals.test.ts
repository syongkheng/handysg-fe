/* eslint-disable @typescript-eslint/no-require-imports */
declare const process: { cwd(): string };
const path = require("path") as { join(...p: string[]): string; relative(a: string, b: string): string; sep: string };

// The scanner is plain CommonJS so it can also run from the command line: `node scripts/scan-english.cjs src/app`.
const { walk, scan } = require("../../scripts/scan-english.cjs") as {
  walk: (dir: string, out: string[]) => string[];
  scan: (file: string) => { file: string; line: number; text: string }[];
};
const allowlist = require("../../scripts/english-allowlist.json") as { paths: string[] };

const root = process.cwd();
const allowed = allowlist.paths.map((p) => path.join(root, p));

describe("no raw English in screens", () => {
  it("has no hard-coded English text outside the allowlist", () => {
    const hits: string[] = [];
    for (const dir of ["src/app", "src/features", "src/components", "src/api", "src/hooks", "src/auth", "src/config"]) {
      for (const file of walk(path.join(root, dir), [])) {
        if (allowed.some((a) => file === a || file.startsWith(a + path.sep))) continue;
        for (const h of scan(file)) hits.push(`${path.relative(root, file)}:${h.line} ${h.text.slice(0, 80)}`);
      }
    }
    expect(hits).toEqual([]);
  });
});
