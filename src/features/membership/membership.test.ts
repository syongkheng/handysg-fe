import { TIERS, type MembershipSide } from "@/api/membership";
import { isJobSignal, isMembershipSignal, isSignal, type EventSignal } from "@/features/events/eventStream";
import { bannerFor, membershipBanner } from "@/features/events/bannerCopy";
import { catalogs } from "@/i18n/messages";
import { plannedCommissionOf, progressPercent, progressText, thresholdOf, tierLevel, tierName, windowPhrase } from "./membershipText";
import { noticeText } from "./MembershipNotices";
/* eslint-disable @typescript-eslint/no-require-imports */
declare const process: { cwd(): string };
const fs = require("fs") as { readdirSync(d: string): string[]; readFileSync(f: string, e: string): string; statSync(p: string): { isDirectory(): boolean } };
const { join } = require("path") as { join(...p: string[]): string };

const side = (over: Partial<MembershipSide> = {}): MembershipSide => ({
  role: "CUSTOMER", tier: "SILVER", since: "2026-10-01T09:00:00+08:00", jobsCounted: 3, windowDays: 365,
  next: { tier: "GOLD", jobsNeeded: 2 }, dropsTo: null, dropsOn: null, plannedBenefits: { active: false, status: "PLANNED" }, ...over,
});

describe("membership wording", () => {
  it("writes the progress sentence from the API's numbers", () => {
    expect(progressText(side())).toBe("3 of 5 completed jobs to Gold, counted over the last 12 months");
    expect(progressText(side({ jobsCounted: 0, next: { tier: "SILVER", jobsNeeded: 1 } }))).toBe("0 of 1 completed job to Silver, counted over the last 12 months");
    expect(windowPhrase(30)).toBe("the last 30 days");
    expect(progressPercent(side())).toBe(60);
    expect(progressPercent(side({ next: null }))).toBe(100);
  });

  it("knows only the thresholds it was told", () => {
    expect(thresholdOf(side(), "BRONZE")).toBe(0);
    expect(thresholdOf(side(), "GOLD")).toBe(5);
    expect(thresholdOf(side(), "PLATINUM")).toBeUndefined();
    expect(thresholdOf(side({ thresholds: [0, 1, 5, 10, 15] }), "PLATINUM")).toBe(10);
    const ladder = TIERS.map((tier, i) => ({ tier, minJobs: [0, 1, 5, 10, 15][i], plannedCommissionPercent: null }));
    expect(thresholdOf(side({ ladder }), "PLATINUM")).toBe(10);
    expect(plannedCommissionOf(side({ ladder }), "GOLD")).toBeUndefined();
    expect(plannedCommissionOf(side({ ladder: ladder.map((l) => ({ ...l, plannedCommissionPercent: 3 })) }), "GOLD")).toBe(3);
  });

  it("gives a handyman's levels their own names, full and compact, in every language, and leaves the customer's alone", () => {
    const full = { en: ["Junior Handyman", "Senior Handyman", "Principal Handyman", "Master Handyman", "Distinguished Handyman"], zh: ["初级师傅", "高级师傅", "资深师傅", "特级师傅", "杰出师傅"] };
    expect(TIERS.map((x) => tierName(x, "HANDYMAN"))).toEqual(full.en);
    expect(TIERS.map((x) => tierName(x, "HANDYMAN", true))).toEqual(["Junior", "Senior", "Principal", "Master", "Distinguished"]);
    expect(TIERS.map((x) => tierName(x, "CUSTOMER", true))).toEqual(["Bronze", "Silver", "Gold", "Platinum", "Black+"]);
    expect(TIERS.map((x) => catalogs.zh[`membership.tierH.${x}`])).toEqual(full.zh);
    for (const l of ["en", "zh", "ms", "ta"] as const) {
      const names = TIERS.map((k) => catalogs[l][`membership.tierH.${k}`]);
      expect(new Set(names).size).toBe(5);
      for (const k of TIERS) {
        expect(catalogs[l][`membership.tierHShort.${k}`]).toBeTruthy();
        expect(names).not.toContain(catalogs.en[`membership.tier.${k}`]);
      }
    }
    expect(tierName("DIAMOND" as never, "HANDYMAN")).toBe("DIAMOND");
    expect(noticeText({ type: "TIER_UP", tier: "GOLD", role: "HANDYMAN" })).toBe("Your level went up to Principal Handyman.");
    expect(noticeText({ type: "TIER_DOWN", tier: "SILVER", role: "HANDYMAN" })).toBe("Your level changed to Senior Handyman.");
  });

  it("has five levels and the same tier names in every language", () => {
    expect(TIERS.map(tierLevel)).toEqual([1, 2, 3, 4, 5]);
    expect(TIERS.map((x) => tierName(x, "CUSTOMER"))).toEqual(["Bronze", "Silver", "Gold", "Platinum", "Black+"]);
    for (const l of ["zh", "ms", "ta"] as const) for (const k of TIERS) expect(catalogs[l][`membership.tier.${k}`]).toBe(catalogs.en[`membership.tier.${k}`]);
  });

  it("never says save, free, discount applied, or shows a commission as taken, in any language's English source", () => {
    const en = Object.entries(catalogs.en).filter(([k]) => k.startsWith("membership."));
    const text = en.map(([, v]) => (typeof v === "string" ? v : `${v.one} ${v.other}`)).join("\n");
    expect(text).not.toMatch(/\b(save|saved|saving|free|discount applied|you earn|deducted|charged)\b/i);
    expect(catalogs.en["membership.planned"]).toBe("Planned, not active yet");
    expect(catalogs.en["membership.noPayment"]).toBe("HandySG does not take any payment or commission today.");
  });

  it("words notices from the type and tier only", () => {
    expect(noticeText({ type: "TIER_UP", tier: "GOLD", role: "CUSTOMER" })).toBe("Your level went up to Gold.");
    expect(noticeText({ type: "TIER_DOWN", tier: "SILVER", role: "CUSTOMER" })).toBe("Your level changed to Silver.");
    expect(noticeText({ type: "TIER_DOWN_WARNING_30", tier: "SILVER", role: "CUSTOMER" })).toMatch(/30 days/);
    expect(noticeText({ type: "SOMETHING_NEW" as never, tier: "SILVER", role: "CUSTOMER" })).toBe("Your membership level changed.");
  });
});

describe("membership live signal", () => {
  const member: EventSignal = { type: "MEMBERSHIP", kind: "TIER_UP", role: "CUSTOMER" };
  const job: EventSignal = { type: "message", jobId: "Jb000001", kind: "MESSAGE", side: "CUSTOMER", by: "HANDYMAN", trade: "PLUMBER" };

  it("is accepted from the stream, and told apart from job signals", () => {
    expect(isSignal(member)).toBe(true);
    expect(isSignal({ type: "MEMBERSHIP", kind: "TIER_UP" })).toBe(false);
    expect(isSignal({ type: "MEMBERSHIP", kind: "TIER_UP", role: "ADMIN" })).toBe(false);
    expect(isMembershipSignal(member)).toBe(true);
    expect(isJobSignal(member)).toBe(false);
    expect(isJobSignal(job)).toBe(true);
  });

  it("has a banner that carries no content, for the kinds it knows", () => {
    expect(membershipBanner(member)).toMatchObject({ title: "Your membership level changed", path: "/membership", needsYou: false });
    expect(membershipBanner({ kind: "TIER_DOWN_WARNING_7", role: "HANDYMAN" })).toMatchObject({ title: "Your membership level may change soon", needsYou: true });
    expect(membershipBanner({ kind: "NEW_KIND", role: "CUSTOMER" })).toBeUndefined();
    expect(JSON.stringify(membershipBanner(member))).not.toMatch(/Gold|Silver|Bronze|Platinum|Black/);
  });

  it("is not mistaken for a job banner", () => {
    expect(bannerFor({ kind: "TIER_UP", trade: "" })).toBeUndefined();
  });
});

describe("the tier stays private", () => {
  const read = (dir: string): string[] =>
    fs.readdirSync(dir).flatMap((f: string): string[] => {
      const p = join(dir, f);
      return fs.statSync(p).isDirectory() ? read(p) : /\.(tsx?)$/.test(f) && !/\.test\./.test(f) ? [p] : [];
    });

  it("no job, offer, favourite, handyman or chat code imports membership", () => {
    const root = join(process.cwd(), "src/features");
    const offenders = ["jobs", "offers", "favourites", "work", "chat", "booking", "handyman", "home"]
      .flatMap((d) => read(join(root, d)))
      .filter((f) => /membership/i.test(fs.readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });

  it("only the membership page and the Home, Profile and Wallet cards import it from the app folder", () => {
    const offenders = read(join(process.cwd(), "src/app"))
      .filter((f) => /features\/membership/.test(fs.readFileSync(f, "utf8")))
      .map((f) => f.slice(join(process.cwd(), "src/app/").length))
      .sort();
    expect(offenders).toEqual(["(tabs)/index.tsx", "(tabs)/profile.tsx", "(tabs)/wallet.tsx", "membership.tsx"]);
  });
});
