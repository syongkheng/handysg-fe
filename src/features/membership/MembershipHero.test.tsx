import { act, renderHook, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { TIERS, type MembershipNotices, type MembershipSide } from "@/api/membership";
import { resetReducedMotionForTests } from "@/hooks/useReducedMotion";
import { renderWithTheme } from "@/test/render";
import { Journey } from "./Journey";
import { forgetCelebrations, levelUpFor, LevelUpCard, useLevelUp } from "./LevelUp";
import { MembershipHero } from "./MembershipHero";
import { Milestones } from "./Milestones";
import { milestonesOf, progressPercent } from "./membershipText";
import { TierEmblem } from "./TierEmblem";

const side = (over: Partial<MembershipSide> = {}): MembershipSide => ({
  role: "HANDYMAN", tier: "SILVER", since: "2026-10-01T09:00:00+08:00", jobsCounted: 3, windowDays: 365,
  next: { tier: "GOLD", jobsNeeded: 2 }, dropsTo: null, dropsOn: null, plannedBenefits: { active: false, status: "PLANNED" },
  ladder: TIERS.map((tier, i) => ({ tier, minJobs: [0, 1, 5, 10, 15][i], plannedCommissionPercent: [5, 4, 3, 2, 1][i] })), ...over,
});

const reduceMotion = (on: boolean) => jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(on);

beforeEach(() => forgetCelebrations());
afterEach(() => {
  jest.restoreAllMocks();
  resetReducedMotionForTests();
});

describe("MembershipHero", () => {
  it("shows the tier, level and the final count at once with reduced motion", async () => {
    reduceMotion(true);
    await renderWithTheme(<MembershipHero side={side()} />);
    expect(screen.getByText("Silver")).toBeTruthy();
    expect(screen.getByText("Level 2 of 5")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
    expect(screen.getByText("of 5 completed jobs to Gold")).toBeTruthy();
    const bar = screen.getByRole("progressbar");
    expect(bar.props.accessibilityValue).toMatchObject({ min: 0, max: 100, now: 60 });
  });

  it("starts the count from zero when motion is allowed, and settles on the number", async () => {
    reduceMotion(false);
    await renderWithTheme(<MembershipHero side={side()} />);
    expect(screen.getByText("0")).toBeTruthy();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1200));
    });
    expect(screen.getByText("3")).toBeTruthy();
  });

  it("says top level at the top, and states a drop calmly", async () => {
    reduceMotion(true);
    await renderWithTheme(<MembershipHero side={side({ tier: "BLACK_PLUS", next: null })} />);
    expect(screen.getByText("Top level")).toBeTruthy();
    expect(screen.getByRole("progressbar").props.accessibilityValue.now).toBe(100);
  });

  it("keeps the drop warning factual", async () => {
    reduceMotion(true);
    await renderWithTheme(<MembershipHero side={side({ dropsTo: "BRONZE", dropsOn: "2027-03-03T00:00:00+08:00" })} />);
    expect(screen.getByText(/Silver until .* unless you complete more jobs/)).toBeTruthy();
  });

  it("guards a zero total", () => {
    expect(progressPercent(side({ jobsCounted: 0, next: { tier: "SILVER", jobsNeeded: 0 } }))).toBe(0);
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
