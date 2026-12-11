// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Signed in: Sign-in methods, setting a first password, and deleting an account that has no password.
import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { accountApi } from "@/api/account";
import { ApiError } from "@/api/ApiError";
import { authApi, type AuthTokens } from "@/api/auth";
import { getConnectivity } from "@/api/connectivity";
import { socialApi } from "@/api/social";
import { tokenStore } from "@/auth/tokenStore";
import { nativeGoogleSupported, nativeGoogleToken } from "@/features/social/nativeGoogle";
import { resetProviders } from "@/features/social/providers";
import { tokens } from "@/test/authApiMock";
import { appRoutes } from "./routes";

jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(() => Promise.resolve([])), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/account", () => ({ accountApi: { changePassword: jest.fn(), requestExport: jest.fn(), startDeletion: jest.fn(), confirmDeletion: jest.fn() } }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/features/account/useUnfinishedJobs", () => ({ useUnfinishedJobs: () => ({ status: "done", jobs: [] }) }));
const api = authApi as jest.Mocked<typeof authApi>;
const account = accountApi as jest.Mocked<typeof accountApi>;
const social = socialApi as jest.Mocked<typeof socialApi>;
const googleToken = nativeGoogleToken as jest.Mock;

const NONCE = "n".repeat(43);
const GOOGLE = { id: "idGoogle", provider: "google" as const, linkedAt: "2026-12-11T10:00:00+08:00" };
const APPLE = { id: "idApple1", provider: "apple" as const, linkedAt: "2026-12-11T10:00:00+08:00" };
const answer = (hasPassword: boolean): AuthTokens => tokens({ user: { ...tokens().user, hasPassword } });

async function signedIn(hasPassword: boolean, url: string) {
  await tokenStore.set("saved");
  api.refresh.mockResolvedValue(answer(hasPassword));
  await renderRouter(appRoutes, { initialUrl: url });
}
const googleOn = () => {
  social.providers.mockResolvedValue({ google: true, apple: false });
  (nativeGoogleSupported as jest.Mock).mockReturnValue(true);
};
const settle = () => act(async () => void jest.advanceTimersByTime(600));

beforeEach(async () => {
  jest.clearAllMocks();
  resetProviders();
  Object.values(api).forEach((f) => f.mockReset());
  api.listAddresses.mockResolvedValue([]);
  api.logout.mockResolvedValue({ loggedOut: true });
  social.providers.mockResolvedValue({ google: false, apple: false });
  social.identities.mockResolvedValue({ identities: [] });
  social.nonce.mockResolvedValue({ nonce: NONCE, expiresInSeconds: 300 });
  (nativeGoogleSupported as jest.Mock).mockReturnValue(false);
  (getConnectivity as jest.Mock).mockResolvedValue({ status: "ok", color: "绿", timestamp: "t" });
  await tokenStore.clear();
});

describe("Sign-in methods", () => {
  it("is a Profile row only where there is something to manage", async () => {
    await signedIn(true, "/profile");
    await screen.findByText("Change password");
    expect(screen.queryByRole("link", { name: "Sign-in methods" })).toBeNull();
  });

  it("is a Profile row when Google sign-in is on", async () => {
    googleOn();
    await signedIn(true, "/profile");
    expect(await screen.findByRole("link", { name: "Sign-in methods" })).toBeOnTheScreen();
  });

  it("is a Profile row for an account with no password, even with sign-in off", async () => {
    await signedIn(false, "/profile");
    expect(await screen.findByRole("link", { name: "Sign-in methods" })).toBeOnTheScreen();
  });

  it("lists what is linked and offers to link the other provider", async () => {
    googleOn();
    social.identities.mockResolvedValue({ identities: [] });
    await signedIn(true, "/account/sign-in-methods");
    expect(await screen.findByRole("button", { name: "Link Google" })).toBeOnTheScreen();
    expect(screen.getByText("Not linked")).toBeOnTheScreen();
    expect(screen.getByText("Set")).toBeOnTheScreen();
  });

  it("unlinking is disabled with the reason when it is the only way in", async () => {
    social.identities.mockResolvedValue({ identities: [GOOGLE] });
    await signedIn(false, "/account/sign-in-methods");
    const button = await screen.findByRole("button", { name: "Unlink Google" });
    expect(button).toBeDisabled();
    expect(screen.getByText("This is your only way to log in. Set a password or link another account first.")).toBeOnTheScreen();
    expect(screen.getByText("Not set")).toBeOnTheScreen();
  });

  it("with a password, or a second account, unlinking is allowed after an amber confirmation, and this device stays signed in", async () => {
    social.identities.mockResolvedValue({ identities: [GOOGLE, APPLE] });
    social.unlink.mockResolvedValue({ identities: [APPLE], ...answer(false), accessToken: "access-2", refreshToken: "refresh-2" });
    await signedIn(false, "/account/sign-in-methods");
    await fireEvent.press(await screen.findByRole("button", { name: "Unlink Google" }));
    expect(await screen.findByText("Unlink Google?")).toBeOnTheScreen();
    expect(social.unlink).not.toHaveBeenCalled();
    await settle();
    await fireEvent.press(screen.getByRole("button", { name: "Yes, unlink" }));
    expect(social.unlink).toHaveBeenCalledWith("idGoogle", expect.anything());
    expect(await screen.findByText("Google unlinked")).toBeOnTheScreen();
    expect(screen.getByText("You were logged out on your other devices.")).toBeOnTheScreen();
    expect(tokenStore.set).toHaveBeenCalledWith("refresh-2");
  });

  it("an account with a password may unlink its only provider", async () => {
    social.identities.mockResolvedValue({ identities: [GOOGLE] });
    await signedIn(true, "/account/sign-in-methods");
    expect(await screen.findByRole("button", { name: "Unlink Google" })).toBeEnabled();
  });

  it("the server refusing the last sign-in method says so", async () => {
    social.identities.mockResolvedValue({ identities: [GOOGLE] });
    social.unlink.mockRejectedValue(new ApiError(409, "last_sign_in_method", "x"));
    await signedIn(true, "/account/sign-in-methods");
    await fireEvent.press(await screen.findByRole("button", { name: "Unlink Google" }));
    await settle();
    await fireEvent.press(await screen.findByRole("button", { name: "Yes, unlink" }));
    expect(await screen.findByText("This is your only way to log in. Set a password or link another account first.")).toBeOnTheScreen();
  });

  it("links a provider: password first, then Google's own sign-in", async () => {
    googleOn();
    googleToken.mockResolvedValue("google-id-token");
    social.link.mockResolvedValue({ identities: [GOOGLE] });
    await signedIn(true, "/account/sign-in-methods");
    await fireEvent.press(await screen.findByRole("button", { name: "Link Google" }));
    await fireEvent.changeText(await screen.findByLabelText("Password"), "Abcdef1!");
    await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Now choose the Google account")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Continue with Google" }));
    await settle();
    expect(social.link).toHaveBeenCalledWith({ provider: "google", idToken: "google-id-token", nonce: NONCE }, { password: "Abcdef1!" }, expect.anything());
    expect(await screen.findByText("Google linked")).toBeOnTheScreen();
  });

  it("a Google account that belongs to someone else is refused plainly", async () => {
    googleOn();
    googleToken.mockResolvedValue("google-id-token");
    social.link.mockRejectedValue(new ApiError(409, "social_account_in_use", "x"));
    await signedIn(true, "/account/sign-in-methods");
    await fireEvent.press(await screen.findByRole("button", { name: "Link Google" }));
    await fireEvent.changeText(await screen.findByLabelText("Password"), "Abcdef1!");
    await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Continue with Google" }));
    expect(await screen.findByText("That Google account is already used with another HandySG account.")).toBeOnTheScreen();
  });

  it("an account with no password proves it with an emailed code to link", async () => {
    googleOn();
    googleToken.mockResolvedValue("google-id-token");
    social.identities.mockResolvedValue({ identities: [APPLE] });
    social.proofCode.mockResolvedValue({ challengeId: "chProof1", purpose: "LINK_IDENTITY", sentTo: "t***@gmail.com", expiresInSeconds: 600 });
    social.link.mockResolvedValue({ identities: [APPLE, GOOGLE] });
    await signedIn(false, "/account/sign-in-methods");
    await fireEvent.press(await screen.findByRole("button", { name: "Link Google" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Send code" }));
    expect(social.proofCode).toHaveBeenCalledWith("LINK_IDENTITY", expect.anything());
    await fireEvent.changeText(await screen.findByLabelText("6-digit code"), "123456");
    await screen.findByText("Now choose the Google account");
    await fireEvent.press(screen.getByRole("button", { name: "Continue with Google" }));
    await settle();
    expect(social.link).toHaveBeenCalledWith(expect.objectContaining({ provider: "google" }), { challengeId: "chProof1", code: "123456" }, expect.anything());
  });

  it("when the list cannot be loaded it says so and offers to try again", async () => {
    social.identities.mockRejectedValueOnce(new ApiError(0, "network_error", "x"));
    await signedIn(true, "/account/sign-in-methods");
    expect(await screen.findByText("We couldn’t load your sign-in methods.")).toBeOnTheScreen();
    social.identities.mockResolvedValue({ identities: [] });
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Password")).toBeOnTheScreen();
  });
});

describe("Set a password (no password yet)", () => {
  const strong = "Abcdef1!";
  it("replaces Change password with a first password, proved by an emailed code", async () => {
    social.proofCode.mockResolvedValue({ challengeId: "chSet1", purpose: "SET_PASSWORD", sentTo: "t***@gmail.com", expiresInSeconds: 600 });
    social.setPassword.mockResolvedValue({ ...answer(true), accessToken: "access-3", refreshToken: "refresh-3" });
    await signedIn(false, "/account/password");
    expect(await screen.findByRole("header", { name: "Set a password" })).toBeOnTheScreen();
    expect(screen.queryByLabelText("Current password")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Email me a code" }));
    expect(social.proofCode).toHaveBeenCalledWith("SET_PASSWORD", expect.anything());
    await fireEvent.changeText(await screen.findByLabelText("6-digit code"), "123456");
    await fireEvent.changeText(screen.getByLabelText("New password"), strong);
    await fireEvent.changeText(screen.getByLabelText("Confirm new password"), strong);
    await fireEvent.press(screen.getByRole("button", { name: "Set password" }));
    expect(await screen.findByText("Password set")).toBeOnTheScreen();
    expect(social.setPassword).toHaveBeenCalledWith(strong, { kind: "code", challengeId: "chSet1", code: "123456" }, expect.anything());
    expect(tokenStore.set).toHaveBeenCalledWith("refresh-3");
    // The page stays on its own result after the new tokens say the account now has a password.
    expect(screen.queryByLabelText("Current password")).toBeNull();
  });

  it("can be proved with a fresh sign-in of a linked account", async () => {
    googleOn();
    googleToken.mockResolvedValue("google-id-token");
    social.identities.mockResolvedValue({ identities: [GOOGLE] });
    social.setPassword.mockResolvedValue(answer(true));
    await signedIn(false, "/account/password");
    await fireEvent.press(await screen.findByRole("button", { name: "Continue with Google" }));
    await settle();
    expect(await screen.findByText("Confirmed with Google")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("New password"), strong);
    await fireEvent.changeText(screen.getByLabelText("Confirm new password"), strong);
    await fireEvent.press(screen.getByRole("button", { name: "Set password" }));
    await screen.findByText("Password set");
    expect(social.setPassword).toHaveBeenCalledWith(strong, { kind: "social", provider: "google", idToken: "google-id-token", nonce: NONCE }, expect.anything());
  });

  it("a wrong code is refused with the usual message", async () => {
    social.proofCode.mockResolvedValue({ challengeId: "chSet1", purpose: "SET_PASSWORD", sentTo: "t***@gmail.com", expiresInSeconds: 600 });
    social.setPassword.mockRejectedValue(new ApiError(400, "otp_invalid", "x"));
    await signedIn(false, "/account/password");
    await fireEvent.press(await screen.findByRole("button", { name: "Email me a code" }));
    await fireEvent.changeText(await screen.findByLabelText("6-digit code"), "123456");
    await fireEvent.changeText(screen.getByLabelText("New password"), strong);
    await fireEvent.changeText(screen.getByLabelText("Confirm new password"), strong);
    await fireEvent.press(screen.getByRole("button", { name: "Set password" }));
    expect(await screen.findByText("That code is wrong or has expired. Try again, or send a new one.")).toBeOnTheScreen();
  });

  it("an account that has a password still sees Change password", async () => {
    await signedIn(true, "/account/password");
    expect(await screen.findByLabelText("Current password")).toBeOnTheScreen();
  });
});

describe("Delete account with no password", () => {
  const toConfirm = async () => {
    await signedIn(false, "/account/delete");
    await fireEvent.press(await screen.findByRole("button", { name: "Delete my account" }));
    await settle();
    await fireEvent.press(await screen.findByRole("button", { name: "Yes, continue" }));
  };

  it("with sign-in switched off, the emailed code alone is the proof (no password asked)", async () => {
    social.startDeletionSocial.mockResolvedValue({ challengeId: "chDel1", purpose: "DELETE_ACCOUNT", sentTo: "t***@gmail.com", expiresInSeconds: 600 });
    await toConfirm();
    expect(screen.queryByLabelText("Password")).toBeNull();
    await fireEvent.press(await screen.findByRole("button", { name: "Send code" }));
    expect(social.startDeletionSocial).toHaveBeenCalledWith(undefined, expect.anything());
    expect(await screen.findByLabelText("6-digit code")).toBeOnTheScreen();
    account.confirmDeletion.mockResolvedValue({ deleted: true });
    await fireEvent.changeText(screen.getByLabelText("6-digit code"), "123456");
    await fireEvent.press(screen.getByRole("button", { name: "Delete my account permanently" }));
    expect(account.confirmDeletion).toHaveBeenCalledWith("chDel1", "123456", expect.anything());
  });

  it("with sign-in on, a fresh sign-in of the linked account comes first", async () => {
    googleOn();
    googleToken.mockResolvedValue("google-id-token");
    social.identities.mockResolvedValue({ identities: [GOOGLE] });
    social.startDeletionSocial.mockResolvedValue({ challengeId: "chDel1", purpose: "DELETE_ACCOUNT", sentTo: "t***@gmail.com", expiresInSeconds: 600 });
    await toConfirm();
    await fireEvent.press(await screen.findByRole("button", { name: "Continue with Google" }));
    await settle();
    expect(social.startDeletionSocial).toHaveBeenCalledWith({ provider: "google", idToken: "google-id-token", nonce: NONCE }, expect.anything());
    expect(await screen.findByLabelText("6-digit code")).toBeOnTheScreen();
  });

  it("with sign-in on but nothing this device can use, it points to setting a password", async () => {
    social.providers.mockResolvedValue({ google: true, apple: false }); // the device cannot run Google
    social.identities.mockResolvedValue({ identities: [GOOGLE] });
    await toConfirm();
    expect(await screen.findByText(/Can’t confirm with Google or Apple on this device/)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Set a password" })).toBeOnTheScreen();
  });

  it("an account with a password still types it", async () => {
    await tokenStore.set("saved");
    api.refresh.mockResolvedValue(answer(true));
    await renderRouter(appRoutes, { initialUrl: "/account/delete" });
    await fireEvent.press(await screen.findByRole("button", { name: "Delete my account" }));
    await settle();
    await fireEvent.press(await screen.findByRole("button", { name: "Yes, continue" }));
    expect(await screen.findByLabelText("Password")).toBeOnTheScreen();
  });
});
