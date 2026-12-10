// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { accountApi } from "@/api/account";
import { ApiError } from "@/api/ApiError";
import { authApi, type AgeStatus } from "@/api/auth";
import { api as http } from "@/api/client";
import { getConnectivity } from "@/api/connectivity";
import { tokenStore } from "@/auth/tokenStore";
import { challenge, tokens } from "@/test/authApiMock";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/account", () => ({
  accountApi: { giveDateOfBirth: jest.fn(), requestExport: jest.fn(), startDeletion: jest.fn(), confirmDeletion: jest.fn() },
}));
jest.mock("@/api/jobs", () => ({ jobsApi: { list: jest.fn().mockResolvedValue([]), options: jest.fn(), get: jest.fn(), post: jest.fn() } }));
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn().mockResolvedValue([]), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
const api = authApi as jest.Mocked<typeof authApi>;
const account = accountApi as jest.Mocked<typeof accountApi>;

const answer = (ageStatus: AgeStatus) => tokens({ user: { ...tokens().user, ageStatus } });

/** A saved session on this device, restored as the app starts (also a web page refresh). */
async function openSignedIn(ageStatus: AgeStatus, url = "/") {
  await tokenStore.set("saved");
  api.refresh.mockResolvedValue(answer(ageStatus));
  await renderRouter(appRoutes, { initialUrl: url });
}

const asked = () => screen.findByRole("header", { name: "Oops, we’re missing your date of birth" });
const locked = () => screen.findByRole("header", { name: "Sorry, this account is locked" });

async function enter(day: string, month: string, year: string) {
  await fireEvent.changeText(screen.getByLabelText("Day"), day);
  await fireEvent.changeText(screen.getByLabelText("Month"), month);
  await fireEvent.changeText(screen.getByLabelText("Year"), year);
  await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
}

/** The server turning every call down (the real API client reads this). */
const refuse = (status: number, code: string) =>
  jest.spyOn(globalThis, "fetch").mockImplementation(async () => ({ ok: false, status, json: async () => ({ code: status, status: "x", data: { code, message: "no" } }) }) as Response);

/** The dialog's button only listens after half a second. */
async function confirmDate(button = "Yes, that’s right") {
  // renderRouter runs on fake timers.
  await act(async () => void jest.advanceTimersByTime(600));
  await fireEvent.press(screen.getByRole("button", { name: button }));
}

beforeEach(async () => {
  Object.values(api).forEach((f) => f.mockReset());
  Object.values(account).forEach((f) => f.mockReset());
  api.listAddresses.mockResolvedValue([]);
  api.logout.mockResolvedValue({ loggedOut: true });
  (getConnectivity as jest.Mock).mockResolvedValue({ status: "ok", color: "绿", timestamp: "t" });
  await tokenStore.clear();
});

describe("An account without a date of birth", () => {
  it.each(["/", "/profile", "/job/AbCd1234", "/addresses", "/book/plumber", "/handyman", "/login", "/register"])("opening the app at %s shows only the date of birth page", async (url) => {
    await openSignedIn("REQUIRED", url);
    expect(await asked()).toBeOnTheScreen();
    expect(screen).toHavePathname("/date-of-birth");
    expect(screen.queryByRole("button", { name: /^Back/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
  });

  it("can't navigate past it", async () => {
    await openSignedIn("REQUIRED");
    await asked();
    for (const href of ["/", "/profile", "/addresses"] as const) {
      await act(async () => router.push(href));
      expect(screen).toHavePathname("/date-of-birth");
    }
  });

  it("says why in two separate lines", async () => {
    await openSignedIn("REQUIRED");
    await asked();
    expect(screen.getByText("HandySG is for people aged 18 and over, so we need it once before you carry on.")).toBeOnTheScreen();
    expect(screen.getByText("Don’t worry, we keep it encrypted.")).toBeOnTheScreen();
  });

  it("names both documents once, as separate links above Continue", async () => {
    await openSignedIn("REQUIRED");
    await asked();
    expect(screen.getByText("By continuing, you agree to our:")).toBeOnTheScreen();
    expect(screen.getAllByRole("link", { name: "Terms and Conditions" })).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: "Privacy policy" })).toHaveLength(1);
    const flat = JSON.stringify(screen.toJSON());
    const order = ["By continuing", "Terms and Conditions", "Privacy policy", '"Continue"'].map((t) => flat.indexOf(t, flat.indexOf("By continuing")));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it.each([
    ["Terms and Conditions", "/terms"],
    ["Privacy policy", "/privacy"],
  ])("can read the %s and come back", async (name, path) => {
    await openSignedIn("REQUIRED");
    await asked();
    await fireEvent.press(screen.getByRole("link", { name }));
    expect(screen).toHavePathname(path);
    await fireEvent.press(await screen.findByRole("button", { name: "Back to Date of birth" }));
    expect(screen).toHavePathname("/date-of-birth");
  });

  it("can export its data", async () => {
    account.requestExport.mockResolvedValue({ requestId: "r", format: "READABLE", sentTo: "t***@gmail.com" });
    await openSignedIn("REQUIRED");
    await asked();
    await fireEvent.press(screen.getByRole("link", { name: "Export my data" }));
    expect(screen).toHavePathname("/account/export");
    await fireEvent.press(await screen.findByRole("button", { name: "Email my data" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Done" }));
    expect(screen).toHavePathname("/date-of-birth");
  });

  it("can delete the account, and sees that it is done", async () => {
    account.startDeletion.mockResolvedValue(challenge({ purpose: "DELETE_ACCOUNT" }));
    account.confirmDeletion.mockResolvedValue({ deleted: true });
    await openSignedIn("REQUIRED");
    await asked();
    await fireEvent.press(screen.getByRole("link", { name: "Delete account" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Delete my account" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Yes, continue" }));
    await fireEvent.changeText(await screen.findByLabelText("Password"), "Abcdef1!");
    await fireEvent.press(screen.getByRole("button", { name: "Send code" }));
    await fireEvent.changeText(await screen.findByLabelText("6-digit code"), "123456");
    await fireEvent.press(screen.getByRole("button", { name: "Delete my account permanently" }));
    expect(await screen.findByRole("header", { name: "Your account has been deleted" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Back to Home" }));
    expect(await screen.findByText("Hi there")).toBeOnTheScreen();
    expect(screen).toHavePathname("/");
  });

  it("can log out", async () => {
    await openSignedIn("REQUIRED");
    await asked();
    await fireEvent.press(screen.getByRole("button", { name: "Log out" }));
    expect(await screen.findByText("Hi there")).toBeOnTheScreen();
    expect(screen).toHavePathname("/");
  });

  it("reads the date back, and sends nothing until it is confirmed after a moment", async () => {
    account.giveDateOfBirth.mockResolvedValue(answer("OK").user);
    await openSignedIn("REQUIRED");
    await asked();
    await enter("5", "3", "1990");
    expect(screen.getByText("You entered 5 March 1990. Please make sure it’s right, because it can’t be changed once saved.")).toBeOnTheScreen();
    expect(screen.queryByText(/lock/i)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Yes, that’s right" }));
    expect(account.giveDateOfBirth).not.toHaveBeenCalled();
    await confirmDate();
    expect(account.giveDateOfBirth).toHaveBeenCalledWith("1990-03-05", "access-1");
    expect(await screen.findByText("Hi tan_ah_kow")).toBeOnTheScreen();
    expect(screen).toHavePathname("/");
  });

  it("refuses a date that doesn't exist without asking to confirm", async () => {
    await openSignedIn("REQUIRED");
    await asked();
    await enter("31", "2", "1990");
    expect(screen.getByText("That date doesn’t seem to exist. Please check the day, month and year.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Yes, that’s right" })).toBeNull();
  });

  const year = new Date().getFullYear() - 10;
  const LOCK = "Confirm and lock my account";

  it("warns what an under-18 date does, naming the date and age, and lets them go back and correct it", async () => {
    await openSignedIn("REQUIRED");
    await asked();
    await enter("1", "1", String(year));
    expect(screen.getByRole("header", { name: "This will lock your account" })).toBeOnTheScreen();
    expect(
      screen.getByText(
        `You entered 1 January ${year}, which makes you 10 years old. HandySG is only for people aged 18 and over, so if you confirm, your account will be locked and any unfinished jobs closed. This can’t be undone in the app. If that’s a typo, go back and correct it.`,
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Yes, that’s right" })).toBeNull();
    // The second tap of a double tap on Continue does nothing.
    await fireEvent.press(screen.getByRole("button", { name: LOCK }));
    expect(account.giveDateOfBirth).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Go back and correct the date" }));
    expect(screen.queryByRole("header", { name: "This will lock your account" })).toBeNull();
    expect(screen.getByLabelText("Year")).toHaveProp("value", String(year));
    expect(account.giveDateOfBirth).not.toHaveBeenCalled();
  });

  it("locks the account when the under-18 date is confirmed", async () => {
    account.giveDateOfBirth.mockResolvedValue(answer("BLOCKED").user);
    await openSignedIn("REQUIRED");
    await asked();
    await enter("1", "1", String(year));
    await confirmDate(LOCK);
    expect(account.giveDateOfBirth).toHaveBeenCalledWith(`${year}-01-01`, "access-1");
    expect(await locked()).toBeOnTheScreen();
    expect(screen.queryByLabelText("Day")).toBeNull();
    expect(screen.getByRole("link", { name: "Export my data" })).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Delete account" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Log out" })).toBeOnTheScreen();
  });

  it("catches up when the date had already been given", async () => {
    account.giveDateOfBirth.mockRejectedValue(new ApiError(409, "conflict", "Your date of birth has already been given"));
    api.me.mockResolvedValue(answer("OK").user);
    await openSignedIn("REQUIRED");
    await asked();
    await enter("5", "3", "1990");
    await confirmDate();
    expect(await screen.findByText("Hi tan_ah_kow")).toBeOnTheScreen();
  });

  it("shows why it couldn't save, and stays", async () => {
    account.giveDateOfBirth.mockRejectedValue(new ApiError(0, "network_error", "Can't reach HandySG. Check your connection and try again."));
    await openSignedIn("REQUIRED");
    await asked();
    await enter("5", "3", "1990");
    await confirmDate();
    expect(await screen.findByText("Can't reach HandySG. Check your connection and try again.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/date-of-birth");
  });
});

describe("A locked account", () => {
  it.each(["/", "/profile", "/date-of-birth"])("opening the app at %s shows the locked page", async (url) => {
    await openSignedIn("BLOCKED", url);
    expect(await locked()).toBeOnTheScreen();
    expect(screen).toHavePathname("/date-of-birth");
  });

  it("leads back to it from the legal pages", async () => {
    await openSignedIn("BLOCKED");
    await locked();
    await fireEvent.press(screen.getByRole("link", { name: "Privacy policy" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Back to Account locked" }));
    expect(screen).toHavePathname("/date-of-birth");
  });
});

describe("Everyone else", () => {
  it("is never shown the page: a guest or a complete account opening it lands on Home", async () => {
    await renderRouter(appRoutes, { initialUrl: "/date-of-birth" });
    expect(await screen.findByText("Hi there")).toBeOnTheScreen();
    expect(screen).toHavePathname("/");
  });

  it("a complete account keeps the page it opened", async () => {
    await openSignedIn("OK", "/profile");
    expect(await screen.findByRole("button", { name: "Log out" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/profile");
  });
});

describe("Logging in with an account that needs its date of birth", () => {
  it.each([
    ["a log-in", "purpose=LOGIN"],
    ["an unfinished sign-up", "purpose=VERIFY_EMAIL&flow=register"],
  ])("goes from the code step of %s to the page", async (_what, query) => {
    api.verifyOtp.mockResolvedValue(answer("REQUIRED"));
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    await act(async () => router.push(`/verify?challengeId=ch_1&sentTo=t&${query}`));
    await fireEvent.changeText(await screen.findByLabelText("6-digit code"), "123456");
    expect(await asked()).toBeOnTheScreen();
    expect(screen).toHavePathname("/date-of-birth");
    expect(screen.queryByRole("header", { name: "Check your email" })).toBeNull();
    expect(screen.queryByRole("header", { name: "Enter your code" })).toBeNull();
  });
});

describe("An open session the server turns down", () => {
  it.each([
    ["dob_required", asked],
    ["under_age", locked],
  ] as const)("shuts the app on a 403 %s", async (code, page) => {
    // Through the real client, so the 403 travels the way it does in the app.
    const fetchMock = refuse(403, code);
    await openSignedIn("OK", "/profile");
    await screen.findByRole("button", { name: "Log out" });
        await act(async () => {
      await http.get("/jobs", { token: "someone-elses" }).catch(() => {});
    });
    expect(screen).toHavePathname("/profile");
    await act(async () => {
      await http.get("/jobs", { token: "access-1" }).catch(() => {});
    });
    expect(await page()).toBeOnTheScreen();
    await waitFor(() => expect(screen).toHavePathname("/date-of-birth"));
    fetchMock.mockRestore();
  });
});

describe("An expired session on the page", () => {
  it("asks to log in again", async () => {
    await openSignedIn("REQUIRED");
    await asked();
    api.refresh.mockRejectedValue(new ApiError(401, "unauthorized", "no"));
    const fetchMock = refuse(401, "unauthorized");
    await act(async () => {
      await http.get("/auth/me", { token: "access-1" }).catch(() => {});
    });
    await act(async () => void jest.advanceTimersByTime(100));
    expect(screen).toHavePathname("/login");
    expect(await screen.findByLabelText("Username")).toBeOnTheScreen();
    fetchMock.mockRestore();
  });
});
