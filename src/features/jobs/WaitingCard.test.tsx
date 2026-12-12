import { screen } from "@testing-library/react-native";
import { renderWithTheme } from "@/test/render";
import { customerJob } from "@/test/jobFixtures";
import { WaitingCard } from "./WaitingCard";
import { eligibleLine, openForText } from "./jobFormat";

const NOW = new Date("2026-12-10T12:00:00Z");
const open = { status: "OPEN" as const, trade: "PLUMBER" as const, openSince: "2026-12-10T18:00:00.000+08:00", expiresDt: "2026-12-12T18:00:00.000+08:00" };
const texts = () => screen.queryAllByText(/./).map((n) => n.props.children as string);

describe("WaitingCard", () => {
  it.each([
    [null, false, undefined],
    [5, false, "5 plumbers can see your job"],
    [12, false, "12 plumbers can see your job"],
    [20, true, "20 or more plumbers can see your job"],
  ])("count %s or-more %s", async (n, more, line) => {
    await renderWithTheme(<WaitingCard job={{ ...open, eligibleHandymen: n, eligibleHandymenOrMore: more }} now={NOW} />);
    if (line) expect(screen.getByText(line)).toBeOnTheScreen();
    else expect(screen.queryByText(/can see your job/)).toBeNull();
    expect(screen.queryByText(/^0 /)).toBeNull();
  });

  it("reads in order: count, open for, auto-cancel", async () => {
    await renderWithTheme(<WaitingCard job={{ ...open, eligibleHandymen: 12, eligibleHandymenOrMore: false }} now={NOW} />);
    const t = texts();
    expect(t[0]).toBe("12 plumbers can see your job");
    expect(t[1]).toBe("Open for 2 hours");
    expect(t[2]).toMatch(/^No one has accepted yet\./);
  });

  it("renders in the dark theme too", async () => {
    await renderWithTheme(<WaitingCard job={{ ...open, eligibleHandymen: 6, eligibleHandymenOrMore: false }} now={NOW} />, { preference: "dark" });
    expect(screen.getByText("6 plumbers can see your job")).toBeOnTheScreen();
  });

  it("is hidden when the job isn't open", async () => {
    await renderWithTheme(<WaitingCard job={{ ...customerJob({ status: "ACCEPTED" }), eligibleHandymen: 12, eligibleHandymenOrMore: false }} now={NOW} />);
    expect(texts()).toEqual([]);
  });

  it("copes with an older server that sends nothing new", async () => {
    await renderWithTheme(<WaitingCard job={{ status: "OPEN", trade: "LOCKSMITH", expiresDt: null } as never} now={NOW} />);
    expect(texts()).toEqual([]);
  });
});

describe("eligibleLine", () => {
  it("uses the trade's plural", async () => {
    expect(eligibleLine("ELECTRICIAN", 7)).toBe("7 electricians can see your job");
    expect(eligibleLine("LOCKSMITH", 20, true)).toBe("20 or more locksmiths can see your job");
    expect(eligibleLine("PLUMBER", 1)).toBe("1 plumber can see your job");
  });
  it("says nothing for null or zero", async () => {
    expect(eligibleLine("PLUMBER", null)).toBeUndefined();
    expect(eligibleLine("PLUMBER", 0)).toBeUndefined();
  });
});

describe("openForText", () => {
  const at = (ms: number) => new Date(NOW.getTime() - ms);
  const iso = NOW.toISOString();
  it.each([
    [0, "Just posted"],
    [59_000, "Just posted"],
    [60_000, "Open for 1 minute"],
    [5 * 60_000, "Open for 5 minutes"],
    [60 * 60_000, "Open for 1 hour"],
    [2 * 3_600_000, "Open for 2 hours"],
    [24 * 3_600_000, "Open for 1 day"],
    [49 * 3_600_000, "Open for 2 days"],
  ])("%d ms → %s", (ms, text) => {
    expect(openForText(iso, new Date(NOW.getTime() + ms))).toBe(text);
  });
  it("a future or bad time reads as just posted", async () => {
    expect(openForText(iso, at(60_000))).toBe("Just posted");
    expect(openForText("nope", NOW)).toBe("Just posted");
  });
});

describe("WaitingCard hidden-until note", () => {
  const note = "Handymen will see your job from Sun 10 Jan. You can still change or cancel it.";
  it("shows it first when the server sends a future date, and nothing when absent", async () => {
    await renderWithTheme(<WaitingCard job={{ ...open, visibleToHandymenFrom: "2027-01-10" }} now={NOW} />);
    expect(texts()[0]).toBe(note);
  });
  it("is absent without the field (older server) or when null", async () => {
    await renderWithTheme(<WaitingCard job={{ ...open, visibleToHandymenFrom: null }} now={NOW} />);
    expect(screen.queryByText(/Handymen will see your job/)).toBeNull();
  });
});
