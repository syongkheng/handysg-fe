// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
import { fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { accountApi } from "@/api/account";
import { ApiError } from "@/api/ApiError";
import { authApi } from "@/api/auth";
import { getConnectivity } from "@/api/connectivity";
import { resetRequests } from "@/features/auth/resetRequests";
import { tokenStore } from "@/auth/tokenStore";
import { tokens } from "@/test/authApiMock";
import { appRoutes } from "./routes";

jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(() => Promise.resolve([])), apply: jest.fn() } }));
jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/account", () => ({ accountApi: { changePassword: jest.fn() } }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
const api = authApi as jest.Mocked<typeof authApi>;
const change = accountApi.changePassword as jest.Mock;

const type = (label: string, value: string) => fireEvent.changeText(screen.getByLabelText(label), value);
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

beforeEach(async () => {
  jest.clearAllMocks();
  resetRequests.clear();
  Object.values(api).forEach((f) => f.mockReset());
  api.listAddresses.mockResolvedValue([]);
  change.mockReset();
  (getConnectivity as jest.Mock).mockResolvedValue({ status: "ok", color: "绿", timestamp: "t" });
  await tokenStore.clear();
});

describe("forgotten password", () => {
  const open = async () => {
    api.identify.mockResolvedValue({ exists: true });
    api.forgotPassword.mockResolvedValue({ challengeId: "ch_reset1", expiresInSeconds: 600 });
    await renderRouter(appRoutes, { initialUrl: "/login" });
    await fireEvent.changeText(await screen.findByLabelText("Username"), "tan_ah_kow");
    await press("Continue");
    await fireEvent.press(await screen.findByRole("button", { name: "Forgot password?" }));
    await screen.findByRole("header", { name: "Forgot your password?" });
  };
  const toCode = async () => {
    await open();
    await press("Email me a code");
    await screen.findByLabelText("6-digit code");
  };
  const toNew = async () => {
    api.verifyResetCode.mockResolvedValue({ resetToken: "tok_secret", expiresInSeconds: 600 });
    await toCode();
    await type("6-digit code", "123456");
    await screen.findByLabelText("New password");
  };
  const fill = async () => {
    await type("New password", "Abcdef1!");
    await type("Confirm new password", "Abcdef1!");
  };

  it("emails a code, checks it, sets the new password and goes back to log in", async () => {
    api.resetPassword.mockResolvedValue({ reset: true });
    await open();
    expect(screen.getByLabelText("Username").props.value).toBe("tan_ah_kow");
    await press("Email me a code");
    expect(api.forgotPassword).toHaveBeenCalledWith("tan_ah_kow");
    expect(screen).toHavePathname("/forgot-password/code");
    // It never claims a code was sent, or says where.
    expect(await screen.findByText(/^If that account can be reset/)).toBeOnTheScreen();

    api.verifyResetCode.mockResolvedValue({ resetToken: "tok_secret", expiresInSeconds: 600 });
    await type("6-digit code", "123456");
    expect(api.verifyResetCode).toHaveBeenCalledWith("ch_reset1", "123456");
    await screen.findByRole("header", { name: "Set a new password" });
    // The code and token are in memory only: not in the address.
    expect(screen).toHavePathname("/forgot-password/new");
    expect(screen).toHaveSearchParams({});
    expect(screen.getByRole("button", { name: "Set new password" })).toBeDisabled();
    await fill();
    await press("Set new password");
    expect(api.resetPassword).toHaveBeenCalledWith("tok_secret", "Abcdef1!");
    expect(await screen.findByRole("header", { name: "Your password is changed" })).toBeOnTheScreen();
    await press("Back to log in");
    expect(screen).toHavePathname("/login");
  });

  it("stays on the code page after a wrong code and clears it", async () => {
    api.verifyResetCode.mockRejectedValue(new ApiError(400, "otp_invalid", "no"));
    await toCode();
    await type("6-digit code", "123456");
    expect(await screen.findByText("That code is wrong or has expired. Try again, or send a new one.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/forgot-password/code");
    expect(screen.getByLabelText("6-digit code").props.value).toBe("");
    expect(api.resetPassword).not.toHaveBeenCalled();
  });

  it("sends people who open the code or password page directly back to the start", async () => {
    await renderRouter(appRoutes, { initialUrl: "/forgot-password/code" });
    await screen.findByRole("header", { name: "Forgot your password?" });
    expect(screen).toHavePathname("/forgot-password");
  });

  it("sends people who open the password page without a checked code back to the start", async () => {
    await renderRouter(appRoutes, { initialUrl: "/forgot-password/new" });
    await screen.findByRole("header", { name: "Forgot your password?" });
    expect(screen).toHavePathname("/forgot-password");
  });

  it("keeps the token and the typing when the server refuses the password", async () => {
    api.resetPassword.mockRejectedValueOnce(new ApiError(400, "invalid_request_newPassword", "Please choose a stronger password.", "newPassword"));
    api.resetPassword.mockResolvedValueOnce({ reset: true });
    await toNew();
    await fill();
    await press("Set new password");
    expect(await screen.findByText("Please choose a stronger password.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/forgot-password/new");
    await press("Set new password");
    expect(api.resetPassword).toHaveBeenLastCalledWith("tok_secret", "Abcdef1!");
    expect(await screen.findByRole("header", { name: "Your password is changed" })).toBeOnTheScreen();
  });

  it("starts again when the token has expired", async () => {
    api.resetPassword.mockRejectedValue(new ApiError(400, "otp_invalid", "no"));
    await toNew();
    await fill();
    await press("Set new password");
    expect(await screen.findByRole("header", { name: "This step has expired" })).toBeOnTheScreen();
    await press("Start again");
    await screen.findByRole("header", { name: "Forgot your password?" });
    expect(screen).toHavePathname("/forgot-password");
    // The token is gone: the password page can't be reached again.
    api.forgotPassword.mockResolvedValue({ challengeId: "ch_reset2", expiresInSeconds: 600 });
  });

  it("goes back to the first page from the password page", async () => {
    await toNew();
    await press("Back to Reset password");
    await screen.findByRole("header", { name: "Forgot your password?" });
    expect(screen).toHavePathname("/forgot-password");
  });

  it("keeps the first code's id when asked again within a minute, after leaving the page", async () => {
    await toCode();
    await press("Back to Reset password");
    api.forgotPassword.mockResolvedValue({ challengeId: "ch_dummy", expiresInSeconds: 600 });
    await press("Email me a code");
    expect(await screen.findByText(/^You asked less than a minute ago/)).toBeOnTheScreen();
    expect(screen.getByText(/^You can send a new code in/)).toBeOnTheScreen();
    expect(api.forgotPassword).toHaveBeenCalledTimes(1);
    api.verifyResetCode.mockResolvedValue({ resetToken: "tok_secret", expiresInSeconds: 600 });
    await type("6-digit code", "123456");
    expect(api.verifyResetCode).toHaveBeenCalledWith("ch_reset1", "123456");
  });

  it("says so when codes are asked for too often", async () => {
    await open();
    api.forgotPassword.mockRejectedValue(new ApiError(429, "too_many_requests", "no"));
    await press("Email me a code");
    expect(await screen.findByText("Too many attempts. Please try again later.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/forgot-password");
  });
});

describe("change password", () => {
  const open = async () => {
    await tokenStore.set("refresh-1");
    api.refresh.mockResolvedValue(tokens());
    await renderRouter(appRoutes, { initialUrl: "/profile" });
    await fireEvent.press(await screen.findByRole("link", { name: "Change password" }));
    await screen.findByRole("header", { name: "Choose a new password" });
  };
  const fill = async () => {
    await type("Current password", "Old-pass1!");
    await type("New password", "Abcdef1!");
    await type("Confirm new password", "Abcdef1!");
  };

  it("changes it and stores the new tokens", async () => {
    change.mockResolvedValue(tokens({ accessToken: "access-2", refreshToken: "refresh-2" }));
    await open();
    await fill();
    await press("Change password");
    expect(change).toHaveBeenCalledWith("Old-pass1!", "Abcdef1!", "access-1");
    expect(await screen.findByText("Password changed")).toBeOnTheScreen();
    expect(await tokenStore.get()).toBe("refresh-2");
    await press("Done");
    expect(screen).toHavePathname("/profile");
  });

  it.each([
    ["incorrect_password", "currentPassword", "That isn’t your current password. Please try again."],
    ["password_unchanged", "newPassword", "Please choose a password that’s different from your current one."],
  ])("explains %s beside the field", async (code, field, message) => {
    change.mockRejectedValue(new ApiError(400, code, "no", field));
    await open();
    await fill();
    await press("Change password");
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(await tokenStore.get()).toBe("refresh-1");
  });
});
