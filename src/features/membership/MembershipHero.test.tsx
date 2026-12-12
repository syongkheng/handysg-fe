import { act, fireEvent, renderHook, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Platform } from "react-native";
import { TIERS, type MembershipNotices, type MembershipSide } from "@/api/membership";
import { resetReducedMotionForTests } from "@/hooks/useReducedMotion";
import type { ThemeColors } from "@/theme";
import { renderWithTheme } from "@/test/render";
import { Roadmap } from "./Roadmap";
import { benefitsFor } from "./membershipBenefits";
import { forgetCelebrations, levelUpFor, LevelUpCard, useLevelUp } from "./LevelUp";
import { MembershipHero } from "./MembershipHero";
import { Milestones } from "./Milestones";
import { memberSinceText, milestonesOf, progressPercent } from "./membershipText";
import { HANDYMAN_EMBLEM_SHAPES, heroOf, TierEmblem, metalOf } from "./TierEmblem";
import { frameOf, surfaceOf, TierBackdrop } from "./TierBackdrop";
import { MembershipCta } from "./MembershipCta";
import { catalogs } from "@/i18n/messages";
import { color as palette } from "@/theme/tokens.generated";

const side = (over: Partial<MembershipSide> = {}): MembershipSide => ({
  role: "CUSTOMER", tier: "SILVER", since: "2026-10-01T09:00:00+08:00", jobsCounted: 3, windowDays: 365,
  next: { tier: "GOLD", jobsNeeded: 2 }, dropsTo: null, dropsOn: null, plannedBenefits: { active: false, status: "PLANNED" },
  ladder: TIERS.map((tier, i) => ({ tier, minJobs: [0, 1, 5, 10, 15][i], plannedCommissionPercent: [5, 4, 3, 2, 1][i] })), ...over,
});

const light = () => palette.light as never as ThemeColors;
const lin = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const lum = (h: string) => { const [r, g, b] = lin(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a: string, b: string, t: number) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
const H = { includeHiddenElements: true };
const reduceMotion = (on: boolean) => jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(on);

beforeEach(() => forgetCelebrations());
afterEach(() => {
  jest.restoreAllMocks();
  resetReducedMotionForTests();
});

describe("MembershipHero", () => {
  it("shows the tier, level, pips and the plain next-step line at once with reduced motion", async () => {
    reduceMotion(true);
    await renderWithTheme(<MembershipHero side={side()} />);
    expect(screen.getByText("Silver")).toBeTruthy();
    expect(screen.getByText("Level 2 of 5")).toBeTruthy();
    expect(screen.getAllByTestId("pip-done", H)).toHaveLength(3);
    expect(screen.getAllByTestId("pip-todo", H)).toHaveLength(2);
    expect(screen.getByText("2 more completed jobs to Gold")).toBeTruthy();
    expect(screen.getByText("Jobs confirmed as completed in the last 12 months can count.")).toBeTruthy();
    expect(screen.getByRole("progressbar").props.accessibilityValue).toMatchObject({ min: 0, max: 100, now: 60 });
  });

  it("peeks at the next level, locked, with its name and the jobs it needs", async () => {
    reduceMotion(true);
    await renderWithTheme(<MembershipHero side={side()} />);
    const peek = screen.getByTestId("next-peek");
    expect(peek.props.accessibilityLabel).toBe("Next level: Gold, locked. It needs 5 completed jobs.");
    expect(screen.getByText("Gold")).toBeTruthy();
    expect(screen.getByText("5 completed jobs")).toBeTruthy();
  });

  it("fills the pips from none when motion is allowed, and settles", async () => {
    reduceMotion(false);
    await renderWithTheme(<MembershipHero side={side()} />);
    expect(screen.queryAllByTestId("pip-done", H)).toHaveLength(0);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1200));
    });
    expect(screen.getAllByTestId("pip-done", H)).toHaveLength(3);
  });

  it("shows no pips for a very long way, only the words", async () => {
    reduceMotion(true);
    await renderWithTheme(<MembershipHero side={side({ jobsCounted: 0, next: { tier: "GOLD", jobsNeeded: 40 } })} />);
    expect(screen.queryByTestId("pips", H)).toBeNull();
    expect(screen.getByText("40 more completed jobs to Gold")).toBeTruthy();
  });

  it("has a proud top level with no peek, and no countdown", async () => {
    reduceMotion(true);
    await renderWithTheme(<MembershipHero side={side({ tier: "BLACK_PLUS", next: null })} />);
    expect(screen.getByText("Top level")).toBeTruthy();
    expect(screen.queryByTestId("next-peek")).toBeNull();
    expect(screen.queryByText(/unless you complete/)).toBeNull();
    expect(screen.getByRole("progressbar").props.accessibilityValue.now).toBe(100);
  });

  it("keeps the drop warning factual, and shows a drop date only when sent", async () => {
    reduceMotion(true);
    await renderWithTheme(<MembershipHero side={side({ tier: "BLACK_PLUS", next: null, dropsTo: "PLATINUM", dropsOn: "2027-03-03T00:00:00+08:00" })} />);
    expect(screen.getByText(/Black\+ until .* unless you complete more jobs/)).toBeTruthy();
  });

  it("guards a zero total", () => {
    expect(progressPercent(side({ jobsCounted: 0, next: { tier: "SILVER", jobsNeeded: 0 } }))).toBe(0);
  });
});

describe("tier card designs", () => {
  const sigs = new Map<string, string>();
  it.each(TIERS)("draws the %s backdrop", async (tier) => {
    const { toJSON } = await renderWithTheme(<TierBackdrop tier={tier} sheen={false} />);
    const j = JSON.stringify(toJSON());
    sigs.set(tier, (j.match(/RNSVG(?:Line|Polygon)/g) ?? []).length + ":" + (j.match(/"strokeDasharray"/g) ?? []).length + ":" + (j.match(/"borderStyle":"dashed"/g) ?? []).length);
    expect(j).toContain("RNSVGLinearGradient");
  });
  it("gives every tier its own pattern, and a richer edge higher up", () => {
    expect(new Set(sigs.values()).size).toBe(5);
    const c = light();
    expect(frameOf(c, "BRONZE").borderWidth).toBeLessThan(frameOf(c, "GOLD").borderWidth);
    expect(frameOf(c, "SILVER").borderColor).not.toBe(frameOf(c, "GOLD").borderColor);
  });
  it("keeps muted text at 4.5:1 on every tier backdrop, even with glow and pattern laid over", () => {
    const c = light();
    for (const tier of TIERS) {
      const [, raised] = surfaceOf(c, tier);
      const worst = mix(mix(raised, metalOf(c, tier), 0.12), "#FFFFFF", 0.06);
      expect(contrast(c.heroTextMuted, worst)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.heroText, worst)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("keeps muted text at 4.5:1 on every handyman backdrop, with glow and pattern laid over", () => {
    const c = light();
    for (const tier of TIERS) {
      const [, raised] = surfaceOf(c, tier, "HANDYMAN");
      const worst = mix(mix(raised, metalOf(c, tier, "HANDYMAN"), 0.12), "#FFFFFF", 0.06);
      expect(contrast(c.heroTextMuted, worst)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.heroText, worst)).toBeGreaterThanOrEqual(4.5);
    }
    const h = heroOf(c, "HANDYMAN");
    expect(contrast(c.heroTextMuted, h.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.heroTextMuted, h.raised)).toBeGreaterThanOrEqual(4.5);
  });
  it("draws no sheen with reduced motion", async () => {
    reduceMotion(true);
    const { toJSON } = await renderWithTheme(<TierBackdrop tier="GOLD" />);
    await act(async () => undefined);
    expect(JSON.stringify(toJSON())).not.toContain("skewX");
  });
});

describe("calls to action", () => {
  it("speaks plain facts and no pressure", async () => {
    const mkA = side({ role: "CUSTOMER" });
    await renderWithTheme(<MembershipCta side={mkA} />);
    expect(screen.getByText("Need something fixed?")).toBeTruthy();
    expect(screen.getByText("Jobs confirmed as completed in the last 12 months can count toward Gold.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Book a job" })).toBeTruthy();
  });
  it("has a handyman version, and a top-level version", async () => {
    await renderWithTheme(<MembershipCta side={side({ next: null, tier: "BLACK_PLUS", role: "HANDYMAN" })} />);
    expect(screen.getByText("Jobs confirmed as completed in the last 12 months can count toward your level.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "See open jobs" })).toBeTruthy();
  });
  it("never says save, free, reward, or pressure, in any new string", () => {
    const en = Object.entries(catalogs.en).filter(([k]) => /^membership\.(cta|strip|moreJobs|countedOver|peek|roadmap|rm|benefit|active|plannedShort|card|recap)/.test(k));
    const text = en.map(([, v]) => (typeof v === "string" ? v : `${v.one} ${v.other}`)).join("\n");
    expect(text).not.toMatch(/\b(save|free|rewards?|bonus|limited|hurry|miss out|streak|points?|lose|losing|only \d+ days|exclusive|vip|guaranteed|top \d+ ?%)\b/i);
  });
});

describe("Roadmap and milestones", () => {
  it("shows five levels with your place, reached, next and locked ones", async () => {
    await renderWithTheme(<Roadmap side={side()} />);
    expect(screen.getAllByRole("button")).toHaveLength(5);
    expect(screen.getByText("You are here")).toBeTruthy();
    expect(screen.getByText("Reached")).toBeTruthy();
    expect(screen.getByText("Next level")).toBeTruthy();
    expect(screen.getAllByText("Not reached yet")).toHaveLength(2);
    expect(screen.getByText("5 completed jobs")).toBeTruthy();
    expect(screen.getByLabelText("Membership levels. Scroll sideways to see them all.")).toBeTruthy();
  });

  it("announces each card's state in words and the jobs it needs", async () => {
    await renderWithTheme(<Roadmap side={side({ role: "HANDYMAN" })} />);
    expect(screen.getByRole("button", { name: "Senior Handyman, level 2 of 5. Current level. 1 completed job. Shown as your level in the app. Planned commission 4%." })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Principal Handyman, level 3 of 5\. Locked\. 5 completed jobs/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Junior Handyman, level 1 of 5\. Reached\./ })).toBeTruthy();
  });

  it("chases the next level with the gap and a hedged, calm line", async () => {
    await renderWithTheme(<Roadmap side={side()} />);
    expect(screen.getByText("+2 jobs")).toBeTruthy();
    expect(screen.getByText("2 more completed jobs to reach Gold")).toBeTruthy();
    expect(screen.getByText("Jobs confirmed as completed in the last 12 months can count.")).toBeTruthy();
  });

  it("shows the next level's detail first and switches on a tap, with a planned chip on planned lines", async () => {
    await renderWithTheme(<Roadmap side={side()} />);
    expect(screen.getByText("Gold: what this level brings")).toBeTruthy();
    expect(screen.getAllByText("Planned, not active yet")).toHaveLength(1);
    await fireEvent.press(screen.getByRole("button", { name: /^Platinum,/ }));
    expect(screen.getByText("Platinum: what this level brings")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Platinum,/ }).props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getAllByText("HandySG does not take any payment or commission today.")).toHaveLength(1);
  });

  it("tells a customer only the honest line: coupons are planned and undecided, no numbers", async () => {
    await renderWithTheme(<Roadmap side={side({ role: "CUSTOMER", ladder: undefined })} />);
    expect(screen.getByText("Member coupons and discounts are planned. Details are not decided yet.")).toBeTruthy();
    expect(screen.getAllByText("Planned, not active yet")).toHaveLength(1);
    expect(screen.queryByText(/%|S\$/)).toBeNull();
  });

  it("has every node lit and a proud line at the top level", async () => {
    await renderWithTheme(<Roadmap side={side({ tier: "BLACK_PLUS", next: null })} />);
    expect(screen.getByText("You reached the top level")).toBeTruthy();
    expect(screen.getAllByText("Reached")).toHaveLength(4);
    expect(screen.queryByText("Not reached yet")).toBeNull();
    expect(screen.queryByText("Next level")).toBeNull();
    expect(screen.queryByTestId("gap")).toBeNull();
  });

  it("draws the same, without animation, with reduced motion", async () => {
    reduceMotion(true);
    await renderWithTheme(<Roadmap side={side()} />);
    expect(screen.getAllByRole("button")).toHaveLength(5);
  });

  describe("customer perks", () => {
    const perks = (over: Partial<MembershipSide> = {}) =>
      side({
        role: "CUSTOMER", tier: "SILVER", next: { tier: "GOLD", jobsNeeded: 2 }, plannedBenefits: { active: false, status: "PLANNED" },
        ladder: TIERS.map((tier, i) => ({ tier, minJobs: [0, 1, 5, 10, 15][i], plannedCommissionPercent: null, benefits: i >= 3 ? ["PRIORITY_MATCHING", "PRIORITY_SUPPORT"] : i >= 2 ? ["PRIORITY_MATCHING"] : [] })), ...over,
      });

    it("lists the perks cumulatively from Gold, then the undecided coupons line", () => {
      const ids = (tier: (typeof TIERS)[number], over = {}) => benefitsFor(perks(over), tier).map((b) => b.id);
      expect(ids("SILVER")).toEqual(["recognition", "customer-planned"]);
      expect(ids("GOLD")).toEqual(["recognition", "PRIORITY_MATCHING", "customer-planned"]);
      expect(ids("PLATINUM")).toEqual(["recognition", "PRIORITY_MATCHING", "PRIORITY_SUPPORT", "customer-planned"]);
      // A server that lists only the level's own key still gets the cumulative list.
      expect(benefitsFor(perks({ ladder: perks().ladder!.map((l) => (l.tier === "PLATINUM" ? { ...l, benefits: ["PRIORITY_SUPPORT"] } : l)) }), "PLATINUM").map((b) => b.id)).toEqual(["recognition", "PRIORITY_MATCHING", "PRIORITY_SUPPORT", "customer-planned"]);
    });

    it("says what each perk is, modestly", () => {
      const texts = benefitsFor(perks(), "PLATINUM").map((b) => b.text);
      expect(texts).toContain("Priority matching: your open jobs are listed higher for handymen.");
      expect(texts).toContain("Priority support: your reports are listed ahead of others for our team.");
    });

    it("is planned when the server says nothing or says not live, and active when live", async () => {
      expect(benefitsFor(perks(), "GOLD").find((b) => b.id === "PRIORITY_MATCHING")).toMatchObject({ planned: true, active: false });
      expect(benefitsFor(perks({ perksActive: false }), "GOLD").find((b) => b.id === "PRIORITY_MATCHING")).toMatchObject({ planned: true, active: false });
      expect(benefitsFor(perks({ perksActive: true }), "GOLD").find((b) => b.id === "PRIORITY_MATCHING")).toMatchObject({ planned: false, active: true });
      expect(benefitsFor(perks({ perksActive: true }), "GOLD").find((b) => b.id === "customer-planned")).toMatchObject({ planned: true });
    });

    it("shows a planned chip for planned perks and an Active chip for live ones, coupons always planned", async () => {
      await renderWithTheme(<Roadmap side={perks()} />);
      expect(screen.getAllByText("Priority matching: your open jobs are listed higher for handymen.").length).toBeGreaterThan(1);
      expect(screen.getAllByText("Planned, not active yet")).toHaveLength(2);
      expect(screen.queryByText("Active")).toBeNull();
    });

    it("shows the Active chip when live", async () => {
      await renderWithTheme(<Roadmap side={perks({ perksActive: true })} />);
      expect(screen.getAllByText("Active").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Planned, not active yet")).toHaveLength(1);
    });

    it("does not treat inherited object members as benefits, or crash on odd shapes", () => {
      const odd = (benefits: unknown) => perks({ ladder: perks().ladder!.map((l) => ({ ...l, benefits: benefits as string[] })) });
      for (const bad of [["constructor", "toString", "hasOwnProperty", "__proto__", "valueOf"], "PRIORITY_MATCHING", { PRIORITY_MATCHING: true }, null, 42, [null, 7, {}]]) {
        expect(benefitsFor(odd(bad), "PLATINUM").map((b) => b.id)).toEqual(["recognition", "customer-planned"]);
      }
      expect(benefitsFor(perks({ ladder: "nope" as never }), "GOLD").map((b) => b.id)).toEqual(["recognition", "customer-planned"]);
    });

    it("announces the selected level's detail on iOS, and reads the card's lines in its label", async () => {
      const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => undefined);
      const os = Platform.OS;
      (Platform as { OS: string }).OS = "ios";
      try {
        await renderWithTheme(<Roadmap side={perks({ perksActive: true })} />);
        expect(screen.getByRole("button", { name: /^Gold, level 3 of 5\..*Priority matching: your open jobs are listed higher for handymen\. Active\./ })).toBeTruthy();
        await fireEvent.press(screen.getByRole("button", { name: /^Platinum,/ }));
        expect(announce).toHaveBeenCalledWith(expect.stringContaining("Platinum: what this level brings"));
        expect(announce).toHaveBeenCalledWith(expect.stringContaining("Priority support"));
      } finally {
        (Platform as { OS: string }).OS = os;
      }
    });

    it("lists the Black+ perks cumulatively, in modest words", () => {
      const all = perks({ tier: "BLACK_PLUS", ladder: TIERS.map((tier, i) => ({ tier, minJobs: [0, 1, 5, 10, 15][i], plannedCommissionPercent: null, benefits: i === 4 ? ["PRIORITY_MATCHING", "PRIORITY_SUPPORT", "TIER_PROTECTION", "MEMBER_CARD", "YEAR_RECAP"] : [] })) });
      const texts = benefitsFor(all, "BLACK_PLUS").map((x) => x.text);
      expect(texts).toContain("Level protection: you keep Black+ for longer than other levels after your count falls below it.");
      expect(texts).toContain("Member card: your member-since date and member code.");
      expect(texts).toContain("Year recap: a private summary of your last 12 months on HandySG.");
      expect(benefitsFor(all, "PLATINUM").map((x) => x.text).join()).not.toContain("Year recap");
    });

    it("formats the member-since date from the text, with no time-zone shift", () => {
      expect(memberSinceText("2027-12-03")).toBe("Dec 2027");
      expect(memberSinceText("2027-01-01T00:00:00+08:00")).toBe("Jan 2027");
      expect(memberSinceText("2026-12-31T23:59:59+08:00")).toBe("Dec 2026");
      expect(memberSinceText("nonsense")).toBeUndefined();
      expect(memberSinceText("2027-13-01")).toBeUndefined();
    });

    it("names the top level in the level-protection line by role, never Black+ for a handyman", () => {
      const ladder = TIERS.map((tier, i) => ({ tier, minJobs: [0, 1, 5, 10, 15][i], plannedCommissionPercent: null, benefits: i === 4 ? ["TIER_PROTECTION"] : [] }));
      const text = (role: "CUSTOMER" | "HANDYMAN") => benefitsFor(side({ role, tier: "BLACK_PLUS", ladder }), "BLACK_PLUS").find((b) => b.id === "TIER_PROTECTION")?.text;
      expect(text("CUSTOMER")).toBe("Level protection: you keep Black+ for longer than other levels after your count falls below it.");
      expect(text("HANDYMAN")).toBe("Level protection: you keep Distinguished Handyman for longer than other levels after your count falls below it.");
      expect(text("HANDYMAN")).not.toContain("Black+");
    });

    it("leaves a handyman's levels alone", () => {
      const h = side({ ladder: side().ladder!.map((l) => ({ ...l, benefits: ["PRIORITY_MATCHING"] })), perksActive: true });
      expect(benefitsFor({ ...h, role: "HANDYMAN" }, "GOLD").map((b) => b.id)).toContain("PRIORITY_MATCHING");
    });
  });

  it("builds each level's lines from one config, ignoring keys it does not know and an absent list", () => {
    const known = { priority_help: () => "Priority help" };
    const withKeys = side({ role: "HANDYMAN", ladder: side().ladder!.map((l) => (l.tier === "GOLD" ? { ...l, benefits: ["priority_help", "mystery"] } : l)) });
    expect(benefitsFor(withKeys, "GOLD", known, {}).map((b) => b.text)).toEqual(["Shown as your level in the app", "Planned commission 3%", "Priority help"]);
    expect(benefitsFor(withKeys, "GOLD", known, {}).at(-1)?.planned).toBe(true);
    expect(benefitsFor(side({ role: "HANDYMAN" }), "GOLD", known, {}).map((b) => b.id)).toEqual(["recognition", "commission"]);
    expect(benefitsFor(side({ role: "HANDYMAN" }), "GOLD", known, { HANDYMAN: { GOLD: ["priority_help"] } }).map((b) => b.id)).toContain("priority_help");
    expect(benefitsFor(side({ role: "HANDYMAN", ladder: undefined, plannedBenefits: { active: false, status: "PLANNED" } }), "GOLD").map((b) => b.id)).toEqual(["recognition"]);
  });

  it("lights the milestones the data supports and says how to earn the rest", async () => {
    expect(milestonesOf(side()).map((m) => [m.id, m.earned])).toEqual([["first", true], ["SILVER", true], ["GOLD", false], ["PLATINUM", false], ["top", false]]);
    expect(milestonesOf(side({ tier: "BRONZE", jobsCounted: 0, next: { tier: "SILVER", jobsNeeded: 1 } }))[0].earned).toBe(false);
    expect(milestonesOf(side({ tier: "BLACK_PLUS", next: null })).every((m) => m.earned)).toBe(true);
    await renderWithTheme(<Milestones side={side()} />);
    expect(screen.getAllByText("Earned")).toHaveLength(2);
    expect(screen.getAllByText("Not earned yet")).toHaveLength(3);
    expect(screen.getByText("Reach 5 completed jobs to get to Gold.")).toBeTruthy();
  });

  it("never uses the words save, free, reward or discount applied on the page", async () => {
    reduceMotion(true);
    await renderWithTheme(
      <>
        <MembershipHero side={side()} />
        <Roadmap side={side()} />
        <Milestones side={side()} />
      </>,
    );
    const all = JSON.stringify(screen.toJSON());
    expect(all).not.toMatch(/\b(save|saved|saving|free|rewards?|discount applied|streak|points?|only \d+ days)\b/i);
  });

  const shapes = new Map<string, string>();
  it.each(TIERS)("draws the %s emblem", async (tier) => {
    const { toJSON } = await renderWithTheme(<TierEmblem tier={tier} size={40} />);
    shapes.set(tier, (JSON.stringify(toJSON()).match(/"(?:d|points|r)":"?[^,"}]+/g) ?? []).join("|"));
    expect(shapes.get(tier)).toBeTruthy();
  });
  it("gives every tier its own shape, so tier never depends on colour", () => {
    expect(new Set(shapes.values()).size).toBe(5);
  });
});

describe("level-up moment", () => {
  const notice = (over: Partial<MembershipNotices["items"][number]> = {}) => ({ id: "n1", type: "TIER_UP" as const, role: "HANDYMAN" as const, tier: "SILVER" as const, at: "2026-12-10T10:00:00+08:00", read: false, ...over });
  const list = (...items: MembershipNotices["items"]): MembershipNotices => ({ unread: items.length, items });
  const held = [{ role: "HANDYMAN" as const, tier: "SILVER" as const }];

  it("picks only a new tier-up for a level still held", () => {
    expect(levelUpFor(list(notice()), held)?.id).toBe("n1");
    expect(levelUpFor(list(notice({ read: true })), held)).toBeUndefined();
    expect(levelUpFor(list(notice({ type: "TIER_DOWN" })), held)).toBeUndefined();
    expect(levelUpFor(list(notice({ tier: "GOLD" })), held)).toBeUndefined();
    expect(levelUpFor(null, held)).toBeUndefined();
  });

  it("shows once: it stays until dismissed, then never comes back", async () => {
    const notices = list(notice());
    const { result, rerender } = await renderHook(() => useLevelUp(notices, held));
    expect(result.current.notice?.id).toBe("n1");
    await rerender({});
    expect(result.current.notice?.id).toBe("n1");
    await act(async () => result.current.dismiss());
    expect(result.current.notice).toBeUndefined();
    await rerender({});
    expect(result.current.notice).toBeUndefined();
    const again = await renderHook(() => useLevelUp(notices, held));
    expect(again.result.current.notice).toBeUndefined();
  });

  it("is plain words and a button, with no pressure or reward language", async () => {
    reduceMotion(true);
    const onDone = jest.fn();
    await renderWithTheme(<LevelUpCard tier="GOLD" role="CUSTOMER" onDone={onDone} />);
    expect(screen.getByText("You reached Gold")).toBeTruthy();
    expect(screen.getByText("Level 3 of 5")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Got it" })).toBeTruthy();
  });
});

describe("handyman badge family (HFE-31)", () => {
  const hexOf = (v: string) => v.toLowerCase();
  it("has five distinct emblem shapes, accents and surfaces per role, sharing no colour between roles", () => {
    expect(new Set(Object.values(HANDYMAN_EMBLEM_SHAPES)).size).toBe(5);
    for (const theme of ["light", "dark"] as const) {
      const c = (theme === "light" ? light() : (palette as unknown as { dark?: ThemeColors }).dark ?? light());
      const mine = TIERS.flatMap((tier) => [metalOf(c, tier, "HANDYMAN"), ...surfaceOf(c, tier, "HANDYMAN")]).concat([heroOf(c, "HANDYMAN").bg, heroOf(c, "HANDYMAN").raised, heroOf(c, "HANDYMAN").track]).map(hexOf);
      const theirs = TIERS.flatMap((tier) => [metalOf(c, tier, "CUSTOMER"), ...surfaceOf(c, tier, "CUSTOMER")]).concat([heroOf(c, "CUSTOMER").bg, heroOf(c, "CUSTOMER").raised, heroOf(c, "CUSTOMER").track]).map(hexOf);
      expect(new Set(TIERS.map((tier) => hexOf(metalOf(c, tier, "HANDYMAN")))).size).toBe(5);
      expect(mine.filter((x) => theirs.includes(x))).toEqual([]);
    }
  });
  it.each(TIERS)("draws the %s handyman emblem and backdrop, different from the customer's", async (tier) => {
    const mineE = JSON.stringify((await renderWithTheme(<TierEmblem tier={tier} size={40} role="HANDYMAN" />)).toJSON());
    const theirsE = JSON.stringify((await renderWithTheme(<TierEmblem tier={tier} size={40} />)).toJSON());
    expect(mineE).not.toBe(theirsE);
    const mineB = JSON.stringify((await renderWithTheme(<TierBackdrop tier={tier} role="HANDYMAN" sheen={false} />)).toJSON());
    const theirsB = JSON.stringify((await renderWithTheme(<TierBackdrop tier={tier} sheen={false} />)).toJSON());
    expect(mineB).not.toBe(theirsB);
    expect(mineB).toContain("RNSVGLinearGradient");
  });
  it("tells the five handyman emblems apart by shape alone", async () => {
    const shapes = new Set<string>();
    for (const tier of TIERS) {
      const j = JSON.stringify((await renderWithTheme(<TierEmblem tier={tier} size={40} role="HANDYMAN" locked />)).toJSON());
      shapes.add(j.replace(/#[0-9a-fA-F]{6}/g, "#"));
    }
    expect(shapes.size).toBe(5);
  });
  it.each([["GOLD", false], ["PLATINUM", false], ["BLACK_PLUS", true]] as const)("mounts the one-time sheen for the %s handyman level only at the top (%s)", async (tier, expected) => {
    reduceMotion(false);
    await renderWithTheme(<TierBackdrop tier={tier} role="HANDYMAN" />);
    expect(JSON.stringify(screen.toJSON()).includes('"bottom":0,"overflow":"hidden"')).toBe(expected);
  });
  it("draws no handyman sheen with reduced motion", async () => {
    reduceMotion(true);
    await renderWithTheme(<TierBackdrop tier="BLACK_PLUS" role="HANDYMAN" />);
    await act(async () => undefined);
    expect(JSON.stringify(screen.toJSON())).not.toContain("skewX");
  });
  it("hides the emblem from screen readers and draws the hero in the handyman palette", async () => {
    await renderWithTheme(<MembershipHero side={side({ role: "HANDYMAN", tier: "GOLD", next: { tier: "PLATINUM", jobsNeeded: 2 } })} />);
    expect(screen.getByText("Principal Handyman")).toBeTruthy();
    const j = JSON.stringify(screen.toJSON());
    expect(j).toContain(light().tierHPrincipal);
    expect(j).not.toContain(light().tierGold);
  });
  it("draws the first-job medal in the handyman palette, with no customer colour", async () => {
    await renderWithTheme(<Milestones side={side({ role: "HANDYMAN", tier: "GOLD", jobsCounted: 5 })} />);
    const j = JSON.stringify(screen.toJSON());
    expect(j).toContain(light().tierHDistinguished);
    expect(j).not.toContain(light().tierGold);
  });
});
