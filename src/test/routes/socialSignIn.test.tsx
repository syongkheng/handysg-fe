// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Continue with Google / Apple on Log in, and the pages a new person goes through. The native modules and the
// API are mocked (jest.setup.ts); no real token or network is involved.
import { act, fireEvent, screen } from "@testing-library/react-native";
import { createElement } from "react";
import { Pressable } from "react-native";
import { renderRouter } from "expo-router/testing-library";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { getConnectivity } from "@/api/connectivity";
import { socialApi } from "@/api/social";
import { tokenStore } from "@/auth/tokenStore";
import { SocialError } from "@/features/social/errors";
import { appleModule, nativeAppleToken } from "@/features/social/nativeApple";
import { nativeGoogleSupported, nativeGoogleToken } from "@/features/social/nativeGoogle";
import { resetProviders } from "@/features/social/providers";
import { challenge, tokens } from "@/test/authApiMock";
import { appRoutes } from "./routes";

jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(() => Promise.resolve([])), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
const api = authApi as jest.Mocked<typeof authApi>;
const social = socialApi as jest.Mocked<typeof socialApi>;
const googleToken = nativeGoogleToken as jest.Mock;
const appleToken = nativeAppleToken as jest.Mock;

const NONCE = "n".repeat(43);
const SIGNUP = "s".repeat(43);
const needsSignup = (emailRequired = false) => ({ status: "needs_signup" as const, signupToken: SIGNUP, expiresInSeconds: 600, emailRequired });

function googleOn() {
  social.providers.mockResolvedValue({ google: true, apple: false });
  (nativeGoogleSupported as jest.Mock).mockReturnValue(true);
}
function appleOn() {
  social.providers.mockResolvedValue({ google: false, apple: true });
  (appleModule as jest.Mock).mockReturnValue({
    AppleAuthenticationButtonType: { CONTINUE: 1 },
    AppleAuthenticationButtonStyle: { BLACK: 1, WHITE: 0 },
    // A stand-in for Apple's native button: pressable, so the flow can be driven.
    AppleAuthenticationButton: ({ onPress }: { onPress: () => void }) => createElement(Pressable, { accessibilityRole: "button", accessibilityLabel: "Continue with Apple", onPress }),
  });
  const native = jest.requireMock("@/features/social/nativeApple") as { nativeAppleSupported: jest.Mock };
  native.nativeAppleSupported.mockResolvedValue(true);
}

async function openLogin() {
  await renderRouter(appRoutes, { initialUrl: "/login" });
  await screen.findByLabelText("Username");
}
const tapGoogle = async () => fireEvent.press(await screen.findByRole("button", { name: "Continue with Google" }));
const settle = () => act(async () => void jest.advanceTimersByTime(600));

beforeEach(async () => {
  jest.clearAllMocks();
  resetProviders();
  Object.values(api).forEach((f) => f.mockReset());
  api.listAddresses.mockResolvedValue([]);
  api.logout.mockResolvedValue({ loggedOut: true });
  social.providers.mockResolvedValue({ google: false, apple: false });
  social.nonce.mockResolvedValue({ nonce: NONCE, expiresInSeconds: 300 });
  (nativeGoogleSupported as jest.Mock).mockReturnValue(false);
  (appleModule as jest.Mock).mockReturnValue(null);
  (jest.requireMock("@/features/social/nativeApple") as { nativeAppleSupported: jest.Mock }).nativeAppleSupported.mockResolvedValue(false);
  (getConnectivity as jest.Mock).mockResolvedValue({ status: "ok", color: "绿", timestamp: "t" });
  await tokenStore.clear();
});

describe("the buttons stay hidden", () => {
  it("when the API says neither provider is on", async () => {
    await openLogin();
    await act(async () => {});
    expect(screen.queryByRole("button", { name: "Continue with Google" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Continue with Apple" })).toBeNull();
    expect(screen.queryByText("or")).toBeNull();
  });

  it("when asking the API fails", async () => {
    social.providers.mockRejectedValue(new ApiError(0, "network_error", "Can't reach HandySG."));
    await openLogin();
    await act(async () => {});
    expect(screen.queryByRole("button", { name: "Continue with Google" })).toBeNull();
    // The rest of log-in works as before.
    expect(screen.getByRole("button", { name: "Continue" })).toBeOnTheScreen();
  });

  it("when the API says Google is on but this device cannot run it", async () => {
    social.providers.mockResolvedValue({ google: true, apple: true });
    await openLogin();
    await act(async () => {});
    expect(screen.queryByRole("button", { name: "Continue with Google" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Continue with Apple" })).toBeNull();
  });
});

describe("Log in with Google", () => {
  it("shows the divider, the button and the agreement line below the main action", async () => {
    googleOn();
    await openLogin();
    expect(await screen.findByRole("button", { name: "Continue with Google" })).toBeOnTheScreen();
    expect(screen.getByText("or")).toBeOnTheScreen();
    expect(screen.getByText("By continuing, you agree to our")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Terms and Conditions" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Privacy policy" })).toBeOnTheScreen();
  });

  it("a known account is signed in with the token and its nonce, like a password log-in", async () => {
    googleOn();
    googleToken.mockResolvedValue("google-id-token");
    social.login.mockResolvedValue({ status: "signed_in", ...tokens() });
    await openLogin();
    await tapGoogle();
    await settle();
    expect(googleToken).toHaveBeenCalledWith(NONCE);
    expect(social.login).toHaveBeenCalledWith({ provider: "google", idToken: "google-id-token", nonce: NONCE });
    expect(tokenStore.set).toHaveBeenCalledWith("refresh-1");
  });

  it("closing Google's sheet is not an error and calls nothing", async () => {
    googleOn();
    googleToken.mockResolvedValue(null);
    await openLogin();
    await tapGoogle();
    await settle();
    expect(social.login).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a provider failure shows a neutral message, never the token or what Google said", async () => {
    googleOn();
    googleToken.mockRejectedValue(new SocialError("failed"));
    await openLogin();
    await tapGoogle();
    expect(await screen.findByText("We couldn’t sign you in with Google. Please try again.")).toBeOnTheScreen();
    expect(social.login).not.toHaveBeenCalled();
  });

  it("an unavailable provider says so calmly", async () => {
    googleOn();
    googleToken.mockRejectedValue(new SocialError("unavailable"));
    await openLogin();
    await tapGoogle();
    expect(await screen.findByText("Signing in with Google isn’t available right now. Try another way to log in.")).toBeOnTheScreen();
  });

  it("a refused token (one answer for every check) is the same neutral message", async () => {
    googleOn();
    googleToken.mockResolvedValue("google-id-token");
    social.login.mockRejectedValue(new ApiError(401, "social_token_invalid", "Token is not valid."));
    await openLogin();
    await tapGoogle();
    expect(await screen.findByText("We couldn’t sign you in with Google. Please try again.")).toBeOnTheScreen();
    expect(screen.queryByText("Token is not valid.")).toBeNull();
  });

  it("a network failure getting the nonce shows the network message", async () => {
    googleOn();
    social.nonce.mockRejectedValue(new ApiError(0, "network_error", "Can't reach HandySG. Check your connection and try again."));
    await openLogin();
    await tapGoogle();
    expect(await screen.findByText("Can't reach HandySG. Check your connection and try again.")).toBeOnTheScreen();
    expect(googleToken).not.toHaveBeenCalled();
  });

  it("a new account's email still to verify goes to the code page", async () => {
    googleOn();
    googleToken.mockResolvedValue("t");
    social.login.mockResolvedValue({ status: "verify_email", ...challenge({ challengeId: "ch_verify1", purpose: "VERIFY_EMAIL" }) });
    await openLogin();
    await tapGoogle();
    expect(await screen.findByRole("header", { name: "Check your email" })).toBeOnTheScreen();
  });

  it("the password step also offers the buttons and a wrong password points at the other ways in", async () => {
    googleOn();
    api.identify.mockResolvedValue({ exists: true });
    api.login.mockRejectedValue(new ApiError(401, "invalid_login_credentials", "Invalid"));
    await openLogin();
    await fireEvent.changeText(screen.getByLabelText("Username"), "tan_ah_kow");
    await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    await fireEvent.changeText(await screen.findByLabelText("Password"), "wrong");
    await fireEvent.press(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("That password isn't right. Try again. Try signing in with Google, or reset your password.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeOnTheScreen();
  });

  it("with the providers off a wrong password says nothing about them", async () => {
    api.identify.mockResolvedValue({ exists: true });
    api.login.mockRejectedValue(new ApiError(401, "invalid_login_credentials", "Invalid"));
    await openLogin();
    await fireEvent.changeText(screen.getByLabelText("Username"), "tan_ah_kow");
    await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    await fireEvent.changeText(await screen.findByLabelText("Password"), "wrong");
    await fireEvent.press(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("That password isn't right. Try again.")).toBeOnTheScreen();
  });
});

describe("Log in with Apple", () => {
  it("is offered on iOS when the API and the device allow it, and signs in with the identity token", async () => {
    appleOn();
    appleToken.mockResolvedValue("apple-id-token");
    social.login.mockResolvedValue({ status: "signed_in", ...tokens() });
    await openLogin();
    await fireEvent.press(await screen.findByRole("button", { name: "Continue with Apple" }));
    await settle();
    expect(appleToken).toHaveBeenCalledWith(NONCE);
    expect(social.login).toHaveBeenCalledWith({ provider: "apple", idToken: "apple-id-token", nonce: NONCE });
    expect(tokenStore.set).toHaveBeenCalledWith("refresh-1");
  });

  it("cancelling Apple's sheet is quiet", async () => {
    appleOn();
    appleToken.mockResolvedValue(null);
    await openLogin();
    await fireEvent.press(await screen.findByRole("button", { name: "Continue with Apple" }));
    await settle();
    expect(social.login).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("a new person (needs_signup)", () => {
  async function toSignUp(emailRequired = false) {
    googleOn();
    googleToken.mockResolvedValue("t");
    social.login.mockResolvedValue(needsSignup(emailRequired));
    await openLogin();
    await tapGoogle();
    await screen.findByRole("header", { name: "Choose a username" });
  }
  const fillDob = async (d = "01", m = "01", y = "1990") => {
    await fireEvent.changeText(screen.getByLabelText("Day"), d);
    await fireEvent.changeText(screen.getByLabelText("Month"), m);
    await fireEvent.changeText(screen.getByLabelText("Year"), y);
  };
  const confirmDate = async () => {
    await fireEvent.press(await screen.findByRole("button", { name: "Create account" }));
  };
  const yes = async () => {
    await act(async () => void jest.advanceTimersByTime(600));
    await fireEvent.press(screen.getByRole("button", { name: "Yes, that’s right" }));
  };

  it("asks for a username (empty, never prefilled) and sends nothing without one", async () => {
    await toSignUp();
    expect(screen.getByLabelText("Username").props.value).toBe("");
    await fillDob();
    await confirmDate();
    expect(await screen.findByText(/pick a username of 3–30 letters/)).toBeOnTheScreen();
    expect(social.register).not.toHaveBeenCalled();
  });

  it("reads the date back, then creates the account and signs in", async () => {
    await toSignUp();
    social.register.mockResolvedValue({ status: "signed_in", ...tokens() });
    await fireEvent.changeText(screen.getByLabelText("Username"), "ah_kow");
    await fillDob();
    await confirmDate();
    expect(await screen.findByText(/You entered 1 January 1990/)).toBeOnTheScreen();
    expect(social.register).not.toHaveBeenCalled();
    await yes();
    await settle();
    expect(social.register).toHaveBeenCalledWith({ signupToken: SIGNUP, username: "ah_kow", dateOfBirth: "1990-01-01", acceptTerms: true });
    expect(tokenStore.set).toHaveBeenCalledWith("refresh-1");
  });

  it("someone under 18 is stopped before anything is sent", async () => {
    await toSignUp();
    await fireEvent.changeText(screen.getByLabelText("Username"), "ah_kow");
    const year = String(new Date().getFullYear() - 10);
    await fillDob("01", "01", year);
    await confirmDate();
    expect(await screen.findByText("You must be at least 18 to use HandySG.")).toBeOnTheScreen();
    expect(social.register).not.toHaveBeenCalled();
  });

  it("the server's under_age answer ends the attempt: nothing stored, back to log in", async () => {
    await toSignUp();
    social.register.mockRejectedValue(new ApiError(403, "under_age", "Under 18"));
    await fireEvent.changeText(screen.getByLabelText("Username"), "ah_kow");
    await fillDob();
    await confirmDate();
    await yes();
    expect(await screen.findByText("You must be at least 18 to use HandySG.")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Username")).toBeNull();
    expect(screen.getByRole("button", { name: "Go to log in" })).toBeOnTheScreen();
    expect(tokenStore.set).not.toHaveBeenCalled();
  });

  it("a taken username keeps the page so another can be tried", async () => {
    await toSignUp();
    social.register.mockRejectedValue(new ApiError(409, "username_taken", "taken"));
    await fireEvent.changeText(screen.getByLabelText("Username"), "ah_kow");
    await fillDob();
    await confirmDate();
    await yes();
    expect(await screen.findByText("Someone has just taken “ah_kow”. Pick another username.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Username")).toBeOnTheScreen();
  });

  it("asks for an email only when the server says it is required, then goes to the code step", async () => {
    await toSignUp(true);
    social.register.mockResolvedValue({ status: "verify_email", ...challenge({ challengeId: "ch_verify2", purpose: "VERIFY_EMAIL" }) });
    await fireEvent.changeText(screen.getByLabelText("Username"), "ah_kow");
    await fillDob();
    await confirmDate();
    expect(await screen.findByText("Enter a valid email, like name@example.com.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Email"), "Ah.Kow@Example.com");
    await confirmDate();
    await yes();
    expect(social.register).toHaveBeenCalledWith({ signupToken: SIGNUP, username: "ah_kow", dateOfBirth: "1990-01-01", acceptTerms: true, email: "ah.kow@example.com" });
    expect(await screen.findByRole("header", { name: "Check your email" })).toBeOnTheScreen();
  });

  it("has no email field when the provider shared one", async () => {
    await toSignUp(false);
    expect(screen.queryByLabelText("Email")).toBeNull();
  });

  it("when the server answers needs_signup again, the form and token stay and a neutral link hint shows", async () => {
    await toSignUp(true);
    social.register.mockResolvedValue(needsSignup(true));
    await fireEvent.changeText(screen.getByLabelText("Username"), "ah_kow");
    await fillDob();
    await fireEvent.changeText(screen.getByLabelText("Email"), "ah@example.com");
    await confirmDate();
    await yes();
    expect(await screen.findByText("If you already use HandySG, link this sign-in to your account.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Username")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Link to an account I already have" })).toBeOnTheScreen();
    expect(social.register).toHaveBeenCalledTimes(1);
  });

  it("an expired sign-up says so and starts again", async () => {
    await toSignUp();
    social.register.mockRejectedValue(new ApiError(400, "social_signup_invalid", "x"));
    await fireEvent.changeText(screen.getByLabelText("Username"), "ah_kow");
    await fillDob();
    await confirmDate();
    await yes();
    expect(await screen.findByText("That sign-in took too long. Please start again.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Start again" })).toBeOnTheScreen();
  });

  describe("link to an account I already have", () => {
    const toLink = async () => {
      await toSignUp();
      await fireEvent.press(screen.getByRole("button", { name: "Link to an account I already have" }));
      await screen.findByRole("header", { name: "Link to your account" });
    };

    it("is always offered, and the wording never says whether an account exists", async () => {
      await toLink();
      expect(screen.getByText("If this sign-in matches a HandySG account, we’ll email that account a 6-digit code.")).toBeOnTheScreen();
    });

    it("emails a code, takes it, and signs in", async () => {
      social.linkStart.mockResolvedValue({ challengeId: "chLinkAb", expiresInSeconds: 600 });
      social.linkConfirm.mockResolvedValue({ status: "signed_in", ...tokens() });
      await toLink();
      await fireEvent.press(screen.getByRole("button", { name: "Email me a code" }));
      expect(social.linkStart).toHaveBeenCalledWith(SIGNUP);
      expect(await screen.findByText(/If there’s an account to link/)).toBeOnTheScreen();
      await fireEvent.changeText(screen.getByLabelText("6-digit code"), "123456");
      await settle();
      expect(social.linkConfirm).toHaveBeenCalledWith(SIGNUP, "chLinkAb", "123456");
      expect(tokenStore.set).toHaveBeenCalledWith("refresh-1");
    });

    it("a wrong code gets the usual message and can be retried; resend waits for the cooldown", async () => {
      social.linkStart.mockResolvedValue({ challengeId: "chLinkAb", expiresInSeconds: 600 });
      social.linkConfirm.mockRejectedValue(new ApiError(400, "otp_invalid", "Invalid"));
      await toLink();
      await fireEvent.press(screen.getByRole("button", { name: "Email me a code" }));
      await fireEvent.changeText(await screen.findByLabelText("6-digit code"), "123456");
      expect(await screen.findByText("That code is wrong or has expired. Try again, or send a new one.")).toBeOnTheScreen();
      expect(screen.getByText(/Didn’t get it\? Send a new code in/)).toBeOnTheScreen();
      for (let i = 0; i < 61; i++) await act(async () => void jest.advanceTimersByTime(1000));
      expect(await screen.findByRole("button", { name: "Send a new code" })).toBeOnTheScreen();
    });

    it("too many tries shows the rate-limit message", async () => {
      social.linkStart.mockRejectedValue(new ApiError(429, "too_many_requests", "Too Many"));
      await toLink();
      await fireEvent.press(screen.getByRole("button", { name: "Email me a code" }));
      expect(await screen.findByText("Too many attempts. Please try again later.")).toBeOnTheScreen();
    });
  });
});

it("opened with no sign-up in progress (a link, a reload), the sign-up page sends the person to log in", async () => {
  await renderRouter(appRoutes, { initialUrl: "/social/signup" });
  expect(await screen.findByText("That sign-in took too long. Please start again.")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Go to log in" })).toBeOnTheScreen();
});
