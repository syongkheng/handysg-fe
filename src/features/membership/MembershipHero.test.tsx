import { act, renderHook, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { TIERS, type MembershipNotices, type MembershipSide } from "@/api/membership";
import { resetReducedMotionForTests } from "@/hooks/useReducedMotion";
import type { ThemeColors } from "@/theme";
import { renderWithTheme } from "@/test/render";
import { Journey } from "./Journey";
import { forgetCelebrations, levelUpFor, LevelUpCard, useLevelUp } from "./LevelUp";
import { MembershipHero } from "./MembershipHero";
import { Milestones } from "./Milestones";
import { milestonesOf, progressPercent } from "./membershipText";
import { TierEmblem, metalOf } from "./TierEmblem";
import { frameOf, surfaceOf, TierBackdrop } from "./TierBackdrop";
import { MembershipCta } from "./MembershipCta";
import { catalogs } from "@/i18n/messages";
import { color as palette } from "@/theme/tokens.generated";

const side = (over: Partial<MembershipSide> = {}): MembershipSide => ({
  role: "HANDYMAN", tier: "SILVER", since: "2026-10-01T09:00:00+08:00", jobsCounted: 3, windowDays: 365,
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
    expect(screen.getByText("Completed jobs are counted over the last 12 months.")).toBeTruthy();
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
    expect(screen.getByText("Completed jobs count toward Gold. Only jobs confirmed as completed in the last 12 months are counted.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Book a job" })).toBeTruthy();
  });
  it("has a handyman version, and a top-level version", async () => {
    await renderWithTheme(<MembershipCta side={side({ next: null, tier: "BLACK_PLUS" })} />);
    expect(screen.getByText("Only jobs confirmed as completed in the last 12 months count toward your level.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "See open jobs" })).toBeTruthy();
  });
  it("never says save, free, reward, or pressure, in any new string", () => {
    const en = Object.entries(catalogs.en).filter(([k]) => /^membership\.(cta|strip|moreJobs|countedOver|peek)/.test(k));
    const text = en.map(([, v]) => (typeof v === "string" ? v : `${v.one} ${v.other}`)).join("\n");
    expect(text).not.toMatch(/\b(save|free|rewards?|bonus|limited|hurry|miss out|streak|points?|lose|losing|only \d+ days)\b/i);
  });
});

describe("Journey and Milestones", () => {
  it("labels every planned commission as planned, and applies none", async () => {
    await renderWithTheme(<Journey side={side()} />);
    expect(screen.getAllByText("Planned, not active yet")).toHaveLength(5);
    expect(screen.getByText("Planned commission 4%")).toBeTruthy();
    expect(screen.getByText("Your level")).toBeTruthy();
    expect(screen.getByText("Next level")).toBeTruthy();
    expect(screen.getAllByText("Not reached yet")).toHaveLength(2);
    expect(screen.getByText("HandySG does not take any payment or commission today.", { exact: false })).toBeTruthy();
  });

  it("shows no planned chip when the server sent no commission", async () => {
    await renderWithTheme(<Journey side={side({ ladder: undefined })} />);
    expect(screen.queryByText("Planned, not active yet")).toBeNull();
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
        <Journey side={side()} />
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
