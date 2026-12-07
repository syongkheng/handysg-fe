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
  const fill = async () => {
    await type("6-digit code", "123456");
    await type("New password", "Abcdef1!");
    await type("Confirm new password", "Abcdef1!");
  };

  it("emails a code, sets the new password and goes back to log in", async () => {
    api.resetPassword.mockResolvedValue({ reset: true });
    await open();
    expect(screen.getByLabelText("Username").props.value).toBe("tan_ah_kow");
    await press("Email me a code");
    expect(api.forgotPassword).toHaveBeenCalledWith("tan_ah_kow");
    // It never claims a code was sent, or says where.
    expect(await screen.findByText(/^If that account can be reset/)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Set new password" })).toBeDisabled();
    await fill();
    await press("Set new password");
    expect(api.resetPassword).toHaveBeenCalledWith("ch_reset1", "123456", "Abcdef1!");
    expect(await screen.findByRole("header", { name: "Your password is changed" })).toBeOnTheScreen();
    await press("Back to log in");
    expect(screen).toHavePathname("/login");
  });

  it("keeps the new password after a wrong code", async () => {
    api.resetPassword.mockRejectedValue(new ApiError(400, "otp_invalid", "no"));
    await open();
    await press("Email me a code");
    await screen.findByLabelText("6-digit code");
    await fill();
    await press("Set new password");
    expect(await screen.findByText(/^That code is wrong or has expired/)).toBeOnTheScreen();
    expect(screen.getByLabelText("New password").props.value).toBe("Abcdef1!");
    expect(screen.getByLabelText("6-digit code").props.value).toBe("");
  });

  it("keeps the first code's id when asked again within a minute, after leaving the page", async () => {
    api.resetPassword.mockResolvedValue({ reset: true });
    await open();
    await press("Email me a code");
    await screen.findByLabelText("6-digit code");
    await press("Back to Log in");
    api.forgotPassword.mockResolvedValue({ challengeId: "ch_dummy", expiresInSeconds: 600 });
    await fireEvent.press(await screen.findByRole("button", { name: "Forgot password?" }));
    await press("Email me a code");
    expect(await screen.findByText(/^You asked less than a minute ago/)).toBeOnTheScreen();
    expect(screen.getByText(/^You can send a new code in/)).toBeOnTheScreen();
    expect(api.forgotPassword).toHaveBeenCalledTimes(1);
    await fill();
    await press("Set new password");
    expect(api.resetPassword).toHaveBeenCalledWith("ch_reset1", "123456", "Abcdef1!");
  });

  it("says so when codes are asked for too often", async () => {
    await open();
    api.forgotPassword.mockRejectedValue(new ApiError(429, "too_many_requests", "no"));
    await press("Email me a code");
    expect(await screen.findByText("Too many attempts. Please try again later.")).toBeOnTheScreen();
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
