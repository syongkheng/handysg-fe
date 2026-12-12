import { fireEvent, screen } from "@testing-library/react-native";
import type { JobOptions } from "@/api/jobs";
import { renderWithTheme } from "@/test/render";
import { WhenPicker, type WhenValue } from "./WhenPicker";
import { Platform } from "react-native";
import { DayCalendar, gridMetrics } from "./DayCalendar";
import { bookingVisibleFrom, visibleFromNote } from "./jobFormat";

const ALL = ["MORNING", "AFTERNOON", "EVENING"] as const;
const SLOTS: JobOptions["timeSlots"] = [
  { id: "MORNING", label: "9am – 12pm" },
  { id: "AFTERNOON", label: "12pm – 3pm" },
  { id: "EVENING", label: "3pm – 6pm" },
];
/** `n` consecutive days from 2030-01-07 (far from "today", so labels never turn into Today). */
const days = (n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2030, 0, 7 + i)).toISOString().slice(0, 10));
const options = (n: number): Pick<JobOptions, "dates" | "timeSlots"> => ({ timeSlots: SLOTS, dates: days(n).map((date) => ({ date, timeSlots: [...ALL] })) });

const show = (n: number, value: WhenValue) => {
  const onChange = jest.fn();
  return renderWithTheme(<WhenPicker options={options(n)} value={value} onChange={onChange} tradeName="plumber" />).then(() => onChange);
};

describe("DayCalendar through WhenPicker", () => {
  it("90 bookable days: shows a month calendar with the three windows, hours labelled", async () => {
    await show(90, { urgency: "SCHEDULED", date: "2030-01-08" });
    expect(screen.getByText("Jan 2030")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Tue 8 Jan" })).toBeChecked();
    for (const label of ["9am – 12pm", "12pm – 3pm", "3pm – 6pm"]) expect(screen.getByRole("radio", { name: label })).toBeOnTheScreen();
  });

  it("days before the first and after the last bookable day are visible but disabled, with the reason", async () => {
    await show(90, { urgency: "SCHEDULED", date: "2030-01-08" });
    const before = screen.getByRole("radio", { name: "Sun 6 Jan. Not available to book" });
    expect(before).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Mon 7 Jan" })).toBeEnabled();
  });

  it("pressing a day sends that day and keeps the window; a disabled day sends nothing", async () => {
    const onChange = await show(90, { urgency: "SCHEDULED", date: "2030-01-08", timeSlot: "MORNING" });
    await fireEvent.press(screen.getByRole("radio", { name: "Thu 17 Jan" }));
    expect(onChange).toHaveBeenLastCalledWith({ urgency: "SCHEDULED", date: "2030-01-17", timeSlot: "MORNING" });
    onChange.mockClear();
    await fireEvent.press(screen.getByRole("radio", { name: "Sun 6 Jan. Not available to book" }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("the selected day and window are what the picker reports (a window press keeps the day)", async () => {
    const onChange = await show(90, { urgency: "SCHEDULED", date: "2030-01-17" });
    await fireEvent.press(screen.getByRole("radio", { name: "12pm – 3pm" }));
    expect(onChange).toHaveBeenLastCalledWith({ urgency: "SCHEDULED", date: "2030-01-17", timeSlot: "AFTERNOON" });
  });

  it("months are reachable only inside the bookable range, one at a time", async () => {
    await show(90, { urgency: "SCHEDULED", date: "2030-01-08" });
    expect(screen.getByRole("button", { name: "Previous month" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByText("Feb 2030")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Next month" }));
    await fireEvent.press(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByText("Apr 2030")).toBeOnTheScreen(); // 7 Jan + 89 days = 6 Apr
    expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Sat 6 Apr" })).toBeEnabled();
    expect(screen.getByRole("radio", { name: "Sun 7 Apr. Not available to book" })).toBeDisabled();
  });

  it("an older server (7 days) keeps the day chips: no calendar, same labels", async () => {
    await show(7, { urgency: "SCHEDULED", date: "2030-01-08" });
    expect(screen.queryByText("Jan 2030")).toBeNull();
    expect(screen.queryByRole("button", { name: "Next month" })).toBeNull();
    expect(screen.getByRole("radio", { name: "Tue 8 Jan" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Sun 13 Jan" })).toBeOnTheScreen();
  });

  it("works in the dark theme and the day group is named", async () => {
    await renderWithTheme(<DayCalendar days={days(30)} value="2030-01-08" onSelect={() => {}} label="Day" />, { preference: "dark" });
    expect(screen.getByLabelText("Day")).toBeOnTheScreen();
  });
});

describe("the hidden-until note", () => {
  const NOW = new Date("2030-01-01T04:00:00Z");
  it("says when handymen will see the job, and that it can still change", () => {
    expect(visibleFromNote("2030-02-10", NOW)).toBe("Handymen will see your job from Sun 10 Feb. You can still change or cancel it.");
    // Tomorrow is spelled as a date, so "Tomorrow" is never capitalised mid-sentence.
    expect(visibleFromNote("2030-01-02", NOW)).toBe("Handymen will see your job from Wed 2 Jan. You can still change or cancel it.");
  });
  it("says nothing when the field is absent, null, today or past, or malformed", () => {
    for (const v of [undefined, null, "2030-01-01", "2029-12-01", "soon"]) expect(visibleFromNote(v, NOW)).toBeUndefined();
  });
  it("while booking, works the date out only when the server said how far ahead it opens", () => {
    expect(bookingVisibleFrom("2030-03-31", 30)).toBe("2030-03-01");
    expect(bookingVisibleFrom("2030-03-31", undefined)).toBeUndefined();
    expect(bookingVisibleFrom(undefined, 30)).toBeUndefined();
  });
});

describe("cell size rule", () => {
  it("a cell is never narrower than 44px: wide phones fill the width, narrow ones scroll sideways", () => {
    const wide = gridMetrics(400);
    expect(wide.cell).toBeGreaterThanOrEqual(44);
    expect(wide.scrolls).toBe(false);
    expect(wide.width).toBeLessThanOrEqual(400);
    for (const w of [256, 288, 311, 343]) {
      const m = gridMetrics(w);
      expect(m.cell).toBeGreaterThanOrEqual(44);
      expect(m.width).toBe(m.cell * 7 + m.gap * 6);
      expect(m.scrolls).toBe(m.width > w);
    }
    expect(gridMetrics(256).scrolls).toBe(true); // 320px phone inside card padding
  });
});

describe("keyboard on the web", () => {
  beforeEach(() => jest.replaceProperty(Platform, "OS", "web"));
  afterEach(() => jest.restoreAllMocks());

  it("only the chosen day is in the tab order; arrows move the choice by a day or a week; Home and End jump", async () => {
    const onSelect = jest.fn();
    await renderWithTheme(<DayCalendar days={days(30)} value="2030-01-08" onSelect={onSelect} label="Day" />);
    expect(screen.getByRole("radio", { name: "Tue 8 Jan" }).props.tabIndex).toBe(0);
    expect(screen.getByRole("radio", { name: "Wed 9 Jan" }).props.tabIndex).toBe(-1);
    const key = (k: string) => fireEvent(screen.getByLabelText("Day"), "keyDown", { key: k, preventDefault: () => {} });
    await key("ArrowRight");
    expect(onSelect).toHaveBeenLastCalledWith("2030-01-09");
    await key("ArrowDown");
    expect(onSelect).toHaveBeenLastCalledWith("2030-01-15");
    await key("ArrowLeft");
    expect(onSelect).toHaveBeenLastCalledWith("2030-01-07");
    await key("End");
    expect(onSelect).toHaveBeenLastCalledWith("2030-01-31");
    await key("Home");
    expect(onSelect).toHaveBeenLastCalledWith("2030-01-07");
  });

  it("never moves to a day that isn't offered, and with no choice the first open day is the tab stop", async () => {
    const onSelect = jest.fn();
    await renderWithTheme(<DayCalendar days={days(30)} onSelect={onSelect} label="Day" />);
    expect(screen.getByRole("radio", { name: "Mon 7 Jan" }).props.tabIndex).toBe(0);
    await renderWithTheme(<DayCalendar days={days(3)} value="2030-01-09" onSelect={onSelect} label="Day2" />);
    fireEvent(screen.getByLabelText("Day2"), "keyDown", { key: "ArrowRight", preventDefault: () => {} });
    expect(onSelect).not.toHaveBeenCalled();
  });
});
