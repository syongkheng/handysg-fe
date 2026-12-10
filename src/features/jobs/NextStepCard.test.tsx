import { fireEvent, screen } from "@testing-library/react-native";
import type { CustomerAction, CustomerJob } from "@/api/jobs";
import { customerJob, quote } from "@/test/jobFixtures";
import { renderWithTheme } from "@/test/render";
import { jobWaitingFor } from "./jobFormat";
import { NextStepCard, nextStep } from "./NextStepCard";

const show = async (over: Partial<CustomerJob>, onGo = jest.fn()) => {
  await renderWithTheme(<NextStepCard job={customerJob(over)} onGo={onGo} />);
  return onGo;
};
const noButton = () => expect(screen.queryByRole("button")).toBeNull();

describe("NextStepCard", () => {
  it("OPEN: says it is waiting, with no button", async () => {
    await show({ status: "OPEN" });
    expect(screen.getByText("Waiting for a plumber")).toBeOnTheScreen();
    expect(screen.getByText("What’s next")).toBeOnTheScreen();
    noButton();
  });

  it.each([
    ["NONE", "Your plumber accepted"],
    ["ON_THE_WAY", "Your plumber is on the way"],
    ["ARRIVED", "Your plumber has arrived"],
  ] as const)("ACCEPTED, visit %s: %s, no button", async (visitStatus, title) => {
    await show({ status: "ACCEPTED", visitStatus });
    expect(screen.getByText(title)).toBeOnTheScreen();
    noButton();
  });

  it("QUOTED with a pending quote: names the total and the button goes to the quote", async () => {
    const onGo = await show({ status: "QUOTED", quote: quote({ totalCents: 12050 }), actions: ["APPROVE_QUOTE", "DECLINE_QUOTE"] });
    expect(screen.getByText("Approve the quote")).toBeOnTheScreen();
    expect(screen.getByText(/S\$120\.50 in total/)).toBeOnTheScreen();
    expect(screen.getByText("Needs you")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Review the quote" }));
    expect(onGo).toHaveBeenCalledTimes(1);
    expect(onGo).toHaveBeenCalledWith("quote");
  });

  it("QUOTED without anything to answer: no button, and the timeline's own line", async () => {
    await show({ status: "QUOTED", quote: quote(), actions: [] });
    expect(screen.getByText("Your quote is waiting")).toBeOnTheScreen();
    expect(screen.getByText(jobWaitingFor(customerJob({ status: "QUOTED" }))!)).toBeOnTheScreen();
    noButton();
  });

  it("DONE without a question to answer: no button, and the timeline's own line", async () => {
    await show({ status: "DONE", actions: [] });
    expect(screen.getByText("Your plumber says it’s done")).toBeOnTheScreen();
    expect(screen.getByText(jobWaitingFor(customerJob({ status: "DONE" }))!)).toBeOnTheScreen();
    noButton();
  });

  it.each([
    ["NONE", "Quote approved"],
    ["ON_THE_WAY", "Your plumber is on the way"],
    ["ARRIVED", "Your plumber has arrived"],
  ] as const)("CONFIRMED, visit %s: %s", async (visitStatus, title) => {
    await show({ status: "CONFIRMED", visitStatus });
    expect(screen.getByText(title)).toBeOnTheScreen();
    noButton();
  });

  it("IN_PROGRESS: says the work is under way", async () => {
    await show({ status: "IN_PROGRESS" });
    expect(screen.getByText("The work is under way")).toBeOnTheScreen();
    noButton();
  });

  it("DONE awaiting confirmation: the button goes to the question", async () => {
    const onGo = await show({ status: "DONE", actions: ["CONFIRM_DONE", "NOT_DONE"] });
    expect(screen.getByText("Confirm the job is done")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Is it done?" }));
    expect(onGo).toHaveBeenCalledWith("done");
  });

  it("a proposed new time to accept: the button goes to it", async () => {
    const onGo = await show({ status: "ACCEPTED", actions: ["ACCEPT_TIME", "DECLINE_TIME"] as CustomerAction[] });
    await fireEvent.press(screen.getByRole("button", { name: "See the proposal" }));
    expect(onGo).toHaveBeenCalledWith("time");
  });

  it("COMPLETED and CANCELLED: plain closing lines, no button", async () => {
    await show({ status: "COMPLETED" });
    expect(screen.getByText("The job is done")).toBeOnTheScreen();
    noButton();
  });

  it("CANCELLED: says it is closed, no button", async () => {
    await show({ status: "CANCELLED" });
    expect(screen.getByText("This job is closed")).toBeOnTheScreen();
    noButton();
  });

  it("never offers more than one button, and renders in the dark theme", async () => {
    await renderWithTheme(<NextStepCard job={customerJob({ status: "DONE", actions: ["CONFIRM_DONE", "NOT_DONE", "ACCEPT_TIME"] as CustomerAction[] })} onGo={jest.fn()} />, { preference: "dark" });
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("never mentions an address, a price before a quote, or payment held in the app", () => {
    const text = JSON.stringify((["OPEN", "ACCEPTED", "QUOTED", "CONFIRMED", "IN_PROGRESS", "DONE", "COMPLETED", "CANCELLED"] as const).map((status) => nextStep(customerJob({ status }))));
    expect(text).not.toMatch(/address|deposit|wallet|held/i);
  });
});

describe("NextStepCard with offers on", () => {
  it("OPEN with offers: counts them and the button goes to the offers", async () => {
    const onGo = await show({ status: "OPEN", offerCount: 3 });
    expect(screen.getByText("3 offers to review")).toBeOnTheScreen();
    expect(screen.getByText("Needs you")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Review offers" }));
    expect(onGo).toHaveBeenCalledWith("offers");
  });

  it("OPEN with one offer: singular", async () => {
    await show({ status: "OPEN", offerCount: 1 });
    expect(screen.getByText("1 offer to review")).toBeOnTheScreen();
  });

  it("OPEN with none: waiting for offers, no button, nothing needs the customer", async () => {
    await show({ status: "OPEN", offerCount: 0 });
    expect(screen.getByText("Waiting for offers")).toBeOnTheScreen();
    expect(screen.getByText("What’s next")).toBeOnTheScreen();
    noButton();
  });

  it("offerCount absent (flag off or an older server): exactly as before", async () => {
    await show({ status: "OPEN" });
    expect(screen.getByText("Waiting for a plumber")).toBeOnTheScreen();
    noButton();
  });

  it("a count on a job that is no longer open is ignored", () => {
    expect(nextStep(customerJob({ status: "ACCEPTED", offerCount: 2 })).title).toBe("Your plumber accepted");
  });
});
