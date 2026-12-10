// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { jobsApi } from "@/api/jobs";
import { messagesApi, type Message } from "@/api/messages";
import { CHAT_POLL_MS } from "@/features/chat/ChatScreen";
import { customerJob, handymanJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { handymanJobsApi } from "@/api/handymanJobs";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
jest.mock("@/api/messages", () => ({ ...jest.requireActual("@/api/messages"), messagesApi: { list: jest.fn(), send: jest.fn() } }));
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;
const chat = messagesApi as jest.Mocked<typeof messagesApi>;

const message = (id: string, body: string, mine = false): Message => ({ id, mine, body, at: "2026-11-22T11:48:00+08:00" });
const thread = (messages: Message[], canSend = true, replace = true) => ({ canSend, replace, messages });

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  chat.list.mockReset();
  chat.send.mockReset();
});

const open = async (url = "/job/Jb12abCD/messages") => {
  await renderRouter(appRoutes, { initialUrl: url });
  await screen.findByRole("header", { name: "Messages" });
};

describe("job messages", () => {
  it.each([
    ["customer", () => jobs.get.mockResolvedValue(customerJob({ status: "ACCEPTED", canMessage: true, unreadMessages: 2 })), "/job/Jb12abCD", "Message your plumber, 2 new", "CUSTOMER"],
    ["handyman", () => work.get.mockResolvedValue(handymanJob()), "/work/Jb12abCD", "Message the customer", "HANDYMAN"],
  ])("opens from the %s's job page", async (_who, arrange, url, button, side) => {
    arrange();
    chat.list.mockResolvedValue(thread([message("Ms000001", "See you at 10")]));
    await renderRouter(appRoutes, { initialUrl: url });
    await fireEvent.press(await screen.findByRole("button", { name: button }));
    expect(await screen.findByText("See you at 10")).toBeOnTheScreen();
    expect(chat.list).toHaveBeenCalledWith(side, "Jb12abCD", undefined, "access-1", expect.anything());
  });

  it("keeps the history readable while the handyman on an unfinished job can't act", async () => {
    const job = customerJob({ status: "IN_PROGRESS", canMessage: false });
    jobs.get.mockResolvedValue({ ...job, handyman: { ...customerJob({ status: "ACCEPTED" }).handyman!, available: false } });
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
    expect(await screen.findByRole("button", { name: "Read your messages" })).toBeOnTheScreen();
  });

  it("offers no chat on an open job", async () => {
    jobs.get.mockResolvedValue(customerJob());
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
    await screen.findByRole("header", { name: "Plumber job" });
    expect(screen.queryByRole("button", { name: /message/i })).toBeNull();
  });

  it("asks only for newer messages as it refreshes", async () => {
    chat.list.mockResolvedValueOnce(thread([message("Ms000001", "Hello")])).mockResolvedValue(thread([message("Ms000002", "Coming now")], true, false));
    await open();
    await screen.findByText("Hello");
    await act(async () => {
      await jest.advanceTimersByTimeAsync(CHAT_POLL_MS);
    });
    expect(chat.list).toHaveBeenLastCalledWith("CUSTOMER", "Jb12abCD", expect.stringMatching(/^Ms/), "access-1", expect.anything());
    expect(screen.getByText("Coming now")).toBeOnTheScreen();
    expect(screen.getByText("Hello")).toBeOnTheScreen();
  });

  it("sends a message, once, and clears the box", async () => {
    chat.list.mockResolvedValueOnce(thread([])).mockResolvedValue(thread([], true, false));
    chat.send.mockResolvedValue(message("Ms000003", "On my way", true));
    await open();
    await screen.findByText(/^No messages yet/);
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Message"), "  On my way  ");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));
    expect(chat.send).toHaveBeenCalledWith("CUSTOMER", "Jb12abCD", "On my way", "access-1");
    expect(await screen.findByText("On my way")).toBeOnTheScreen();
    expect(screen.getByLabelText("Message").props.value).toBe("");
  });

  it("customer quick replies add to the draft with a space, and never send", async () => {
    chat.list.mockResolvedValue(thread([]));
    await open();
    await screen.findByText(/^No messages yet/);
    for (const text of ["I’m home", "Please come to the door", "Running late, please wait", "Thank you"]) expect(screen.getByRole("button", { name: `Add “${text}” to your message` })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /On my way/ })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Add “I’m home” to your message" }));
    expect(screen.getByLabelText("Message").props.value).toBe("I’m home");
    await fireEvent.press(screen.getByRole("button", { name: "Add “Thank you” to your message" }));
    expect(screen.getByLabelText("Message").props.value).toBe("I’m home Thank you");
    expect(chat.send).not.toHaveBeenCalled();
  });

  it("handyman quick replies are their own", async () => {
    chat.list.mockResolvedValue(thread([]));
    await open("/work/Jb12abCD/messages");
    await screen.findByText(/^No messages yet/);
    for (const text of ["On my way", "Running a few minutes late", "I’ve arrived", "Could you send a photo?", "Job is done"]) expect(screen.getByRole("button", { name: `Add “${text}” to your message` })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /I’m home/ })).toBeNull();
  });

  it("drops what was shown, sent messages too, when the job gets a new thread", async () => {
    chat.list.mockResolvedValueOnce(thread([message("Ms000001", "Old hello")])).mockResolvedValue(thread([], true, false));
    chat.send.mockResolvedValue(message("Ms000003", "Old reply", true));
    await open();
    await fireEvent.changeText(await screen.findByLabelText("Message"), "Old reply");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("Old reply");
    chat.list.mockResolvedValue(thread([], false));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(CHAT_POLL_MS);
    });
    expect(screen.queryByText("Old hello")).toBeNull();
    expect(screen.queryByText("Old reply")).toBeNull();
  });

  it("keeps the draft when sending fails", async () => {
    chat.list.mockResolvedValue(thread([]));
    chat.send.mockRejectedValue(new ApiError(0, "network_error", "Can't reach HandySG."));
    await open();
    await fireEvent.changeText(await screen.findByLabelText("Message"), "Hi");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Can't reach HandySG.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Message").props.value).toBe("Hi");
  });

  it("has no quick replies once the chat is closed", async () => {
    chat.list.mockResolvedValue(thread([message("Ms000001", "Bye")], false));
    await open();
    await screen.findByText("This chat is closed");
    expect(screen.queryByRole("button", { name: /^Add “/ })).toBeNull();
  });

  it("is read only once closed", async () => {
    chat.list.mockResolvedValue(thread([message("Ms000001", "Thanks")], false));
    await open("/work/Jb12abCD/messages");
    expect(await screen.findByText("This chat is closed")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Message")).toBeNull();
    expect(screen.getByText("Thanks")).toBeOnTheScreen();
  });

  it("says when the messages are no longer the reader's to see", async () => {
    chat.list.mockRejectedValue(new ApiError(404, "entity_not_found", "no"));
    await open("/work/Jb12abCD/messages");
    expect(await screen.findByText("Messages not available")).toBeOnTheScreen();
  });
});
