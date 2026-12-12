import { ApiError } from "@/api/ApiError";
import { bannerFor, supportBanner } from "@/features/events/bannerCopy";
import { isJobSignal, isLicenceSignal, isMembershipSignal, isSignal, isSupportSignal, type EventSignal } from "@/features/events/eventStream";
import { getLocale, resetLanguage, setLanguage } from "@/i18n";
import { areas } from "@/i18n/messages";
import { categoryLabel, isClosedError, statusLabel, supportErrorMessage } from "./supportText";

// Node's modules, typed by hand: the app has no Node types.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require("fs") as { readdirSync(d: string): string[]; readFileSync(f: string, e: string): string; statSync(p: string): { isDirectory(): boolean } };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { join } = require("path") as { join(...p: string[]): string };

afterEach(() => resetLanguage());

const read = (dir: string): string[] =>
  fs.readdirSync(dir).flatMap((f: string): string[] => {
    const p = join(dir, f);
    return fs.statSync(p).isDirectory() ? read(p) : /\.(tsx?)$/.test(f) && !/\.test\./.test(f) ? [p] : [];
  });
const root = process.cwd();
/** The file's code without comments and without type-only imports (types are not data access). */
const code = (f: string) => fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^import type .*$/gm, "").replace(/\/\/.*$/gm, "");
const USES = /api\/support"|features\/support/;

describe("support wording", () => {
  it("shows the fixed warning and an honest aim, in every language", () => {
    const { support } = areas;
    expect(support.en["support.warning"]).toBe("Don’t include passwords, ID numbers or your address.");
    expect(support.en["support.aim"]).toEqual({ one: "We aim to reply within {count} working day. This is an aim, not a promise.", other: "We aim to reply within {count} working days. This is an aim, not a promise." });
    for (const l of ["zh", "ms", "ta"] as const) {
      expect(support[l]["support.warning"]).toBeTruthy();
      expect(Object.keys(support[l]).sort()).toEqual(Object.keys(support.en).sort());
    }
  });

  it("never promises, guarantees or talks about priority or tiers, in any language", () => {
    const BANNED = /priority|guarantee|within 24|urgent support|tier|level|vip|premium|faster|fast-track|instant|immediately/i;
    const strings = Object.values(areas.support).flatMap((m) => Object.values(m).flatMap((v) => (typeof v === "string" ? [v] : [v.one, v.other])));
    expect(strings.filter((s) => BANNED.test(s))).toEqual([]);
    // The staff-only words are the only place "Priority" appears in the app.
    expect(read(join(root, "src/features/support")).filter((f) => BANNED.test(fs.readFileSync(f, "utf8").replace(/\/\/.*$|\/\*[\s\S]*?\*\//g, "")))).toEqual([]);
  });

  it("words the categories and statuses, and an unknown status reads as Open", () => {
    expect(categoryLabel("PAYMENT_RECORD")).toBe("A payment record");
    expect(categoryLabel("HOW_DO_I")).toBe("How do I");
    expect(statusLabel("REPLIED")).toBe("Replied");
    expect(statusLabel("WEIRD" as never)).toBe("Open");
    setLanguage("zh");
    expect(getLocale()).toBe("zh");
    expect(statusLabel("CLOSED")).toBe("已关闭");
  });

  it("words the server's refusals plainly", () => {
    const e = (status: number, code: string) => new ApiError(status, code, "Server words");
    expect(supportErrorMessage(e(409, "support_closed"))).toBe("This request is closed. Please send a new request.");
    expect(supportErrorMessage(e(409, "too_many_open_requests"))).toContain("most open requests");
    expect(supportErrorMessage(e(429, "too_many_requests"))).not.toBe("Server words");
    expect(supportErrorMessage(e(404, "not_found"))).toBe("This request isn’t available.");
    expect(isClosedError(e(409, "support_closed"))).toBe(true);
    expect(isClosedError(e(409, "other"))).toBe(false);
  });
});

describe("the support signal", () => {
  const support: EventSignal = { type: "SUPPORT", kind: "SUPPORT_REPLY", requestId: "Sr12abCD" };
  const job: EventSignal = { type: "job", jobId: "Jb12abCD", kind: "ACCEPTED", side: "CUSTOMER", by: "HANDYMAN", trade: "PLUMBER" };

  it("is its own kind: job, licence and membership narrowing leave it out", () => {
    expect(isSupportSignal(support)).toBe(true);
    expect(isJobSignal(support)).toBe(false);
    expect(isLicenceSignal(support)).toBe(false);
    expect(isMembershipSignal(support)).toBe(false);
    expect(isSupportSignal(job)).toBe(false);
    expect(isJobSignal(job)).toBe(true);
  });

  it("is accepted from the stream only with a kind and a request id", () => {
    expect(isSignal(support)).toBe(true);
    expect(isSignal({ type: "SUPPORT", kind: "SUPPORT_REPLY" })).toBe(false);
    expect(isSignal({ type: "SUPPORT", requestId: "Sr12abCD" })).toBe(false);
  });

  it("the banner says only that there is a reply or that it was closed, never any content", () => {
    expect(supportBanner(support)).toMatchObject({ title: "You have a reply from HandySG support", path: "/support/[id]", params: { id: "Sr12abCD" } });
    expect(supportBanner({ kind: "SUPPORT_CLOSED", requestId: "Sr12abCD" })?.title).toBe("Your support request was closed");
    expect(supportBanner({ kind: "SOMETHING_NEW", requestId: "Sr12abCD" })).toBeUndefined();
    const b = supportBanner(support)!;
    expect(Object.keys(b).sort()).toEqual(["icon", "needsYou", "params", "path", "title"]);
    expect(b.subtitle).toBeUndefined();
    // A job banner reader never takes a support signal for a job.
    expect(bannerFor({ kind: "SUPPORT_REPLY", trade: "" })).toBeUndefined();
  });
});

describe("support stays where it belongs", () => {
  const rel = (f: string, base: string) => f.slice(join(root, base).length + 1);

  it("only the support feature, the statement page and the live-signal files mention the support api or feature", () => {
    const offenders = read(join(root, "src/features"))
      .filter((f) => !f.startsWith(join(root, "src/features/support")))
      .filter((f) => USES.test(code(f)))
      .map((f) => rel(f, "src/features"));
    expect(offenders).toEqual(["statements/StatementView.tsx"]);
  });

  it("only its screens, Profile and Wallet import it from the app folder", () => {
    const offenders = read(join(root, "src/app"))
      .filter((f) => USES.test(code(f)))
      .map((f) => rel(f, "src/app"))
      .sort();
    expect(offenders).toEqual(["(tabs)/profile.tsx", "(tabs)/wallet.tsx", "support/[id].tsx", "support/index.tsx", "support/new.tsx"]);
  });

  it("no job, chat, offer, favourite, membership or handyman code reads support", () => {
    const offenders = ["jobs", "offers", "favourites", "work", "chat", "booking", "handyman", "home", "membership"]
      .flatMap((d) => read(join(root, "src/features", d)))
      .filter((f) => USES.test(code(f)));
    expect(offenders).toEqual([]);
  });

  it("the staff support screens never read the user-side support api, an email or any tier", () => {
    const files = [join(root, "src/features/admin/SupportList.tsx"), join(root, "src/features/admin/supportWording.ts"), join(root, "src/app/admin/support/[id].tsx"), join(root, "src/api/adminSupport.ts")];
    for (const f of files) {
      const src = code(f);
      expect(src).not.toMatch(/\bsupportApi\b|\bemail\b|\btier\b|membership|\bfullName\b|\brealName\b/i);
    }
  });
});
