import { act, fireEvent, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Animated } from "react-native";
import { TIERS } from "@/api/membership";
import { resetReducedMotionForTests } from "@/hooks/useReducedMotion";
import { renderWithTheme } from "@/test/render";
import { metalOf } from "./TierEmblem";
import { TappableEmblem } from "./TappableEmblem";
import type { ThemeColors } from "@/theme";
import { color as palette } from "@/theme/tokens.generated";

const reduceMotion = (on: boolean) => jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(on);
const H = { includeHiddenElements: true } as const;

/** Animated.timing replaced by one that records each sweep and lets the test finish it. */
function fakeTiming() {
  const runs: { duration: number; delay: number; finish: () => void }[] = [];
  jest.spyOn(Animated, "timing").mockImplementation(((_v: unknown, cfg: { duration: number; delay?: number }) => {
    let done: ((r: { finished: boolean }) => void) | undefined;
    return {
      start: (cb?: (r: { finished: boolean }) => void) => {
        done = cb;
        runs.push({ duration: cfg.duration, delay: cfg.delay ?? 0, finish: () => done?.({ finished: true }) });
      },
      stop: () => undefined,
    };
  }) as never);
  return runs;
}

const layout = async () => {
  await fireEvent(screen.getByTestId("sheen", H), "layout", { nativeEvent: { layout: { width: 96, height: 96 } } });
  await act(async () => undefined);
};
const tap = async () => {
  await fireEvent.press(screen.getByTestId("emblem-tap", H));
  await act(async () => undefined);
};

afterEach(() => {
  jest.restoreAllMocks();
  resetReducedMotionForTests();
});

describe("tappable emblem", () => {
  it("does nothing until it is tapped, then sweeps once per tap", async () => {
    reduceMotion(false);
    const runs = fakeTiming();
    await renderWithTheme(<TappableEmblem tier="BLACK_PLUS" role="CUSTOMER" size={96} />);
    await layout();
    expect(runs).toHaveLength(0);
    await tap();
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ duration: 1400, delay: 0 });
    runs[0].finish();
    await tap();
    expect(runs).toHaveLength(2);
  });

  it("ignores a tap while a sweep is running, so sweeps never stack", async () => {
    reduceMotion(false);
    const runs = fakeTiming();
    await renderWithTheme(<TappableEmblem tier="BLACK_PLUS" role="HANDYMAN" size={96} />);
    await layout();
    await tap();
    await tap();
    await tap();
    expect(runs).toHaveLength(1);
    await act(async () => runs[0].finish());
    await tap();
    expect(runs).toHaveLength(2);
  });

  it.each(TIERS.slice(0, 4))("gives the %s level a shorter, subtler sweep than the top level", async (tier) => {
    reduceMotion(false);
    const runs = fakeTiming();
    await renderWithTheme(<TappableEmblem tier={tier} role="HANDYMAN" size={40} />);
    await layout();
    await tap();
    expect(runs).toHaveLength(1);
    expect(runs[0].duration).toBeLessThan(1400);
  });

  it("draws no sweep at all, and ignores taps, with reduced motion", async () => {
    reduceMotion(true);
    const runs = fakeTiming();
    await renderWithTheme(<TappableEmblem tier="BLACK_PLUS" role="CUSTOMER" size={96} />);
    await act(async () => undefined);
    expect(screen.queryByTestId("sheen", H)).toBeNull();
    await tap();
    expect(runs).toHaveLength(0);
  });

  it("recovers when reduced motion is switched on and off mid-sweep, and never replays an old tap", async () => {
    reduceMotion(false);
    const handlers: ((v: boolean) => void)[] = [];
    jest.spyOn(AccessibilityInfo, "addEventListener").mockImplementation(((_n: string, h: (v: boolean) => void) => {
      handlers.push(h);
      return { remove: () => undefined };
    }) as never);
    const runs = fakeTiming();
    await renderWithTheme(<TappableEmblem tier="BLACK_PLUS" role="CUSTOMER" size={96} />);
    await layout();
    await tap();
    expect(runs).toHaveLength(1);
    await act(async () => handlers.forEach((h) => h(true)));
    expect(screen.queryByTestId("sheen", H)).toBeNull();
    await act(async () => handlers.forEach((h) => h(false)));
    await layout();
    expect(runs).toHaveLength(1);
    await tap();
    expect(runs).toHaveLength(2);
  });

  it("is a decorative, 44px-or-larger hit area that is not a tab stop", async () => {
    reduceMotion(false);
    await renderWithTheme(<TappableEmblem tier="SILVER" role="CUSTOMER" size={40} />);
    const press = screen.getByTestId("emblem-tap", H);
    expect(press.props.accessible).toBe(false);
    expect(press.props.importantForAccessibility).toBe("no");
    expect(press.props.focusable).toBe(false);
    expect(JSON.stringify(press.props.style)).toContain('"width":44');
    expect(JSON.stringify(screen.toJSON())).not.toContain('"overflow":"hidden","borderRadius"');
  });
});

describe("accents per role", () => {
  it("shimmers in a handyman accent for a handyman and a customer accent for a customer", () => {
    const c = palette.light as never as ThemeColors;
    for (const tier of TIERS) expect(metalOf(c, tier, "HANDYMAN")).not.toBe(metalOf(c, tier, "CUSTOMER"));
  });
});
