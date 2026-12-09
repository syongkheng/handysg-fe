// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Its own file because it runs on fake timers for the whole file (see verifyResend.test.tsx).
import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { authApi } from "@/api/auth";
import { resetRequests } from "@/features/auth/resetRequests";
import { appRoutes } from "./routes";

jest.useFakeTimers();
jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
const api = authApi as jest.Mocked<typeof authApi>;

const tick = () =>
  act(async () => {
    jest.advanceTimersByTime(1000);
  });

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  resetRequests.clear();
});

describe("Forgotten password: new code", () => {
  it("counts down 60 s, then sends a new code and checks that one", async () => {
    api.forgotPassword.mockResolvedValue({ challengeId: "ch_reset1", expiresInSeconds: 600 });
    await renderRouter(appRoutes, { initialUrl: "/forgot-password?username=tan_ah_kow" });
    await fireEvent.press(await screen.findByRole("button", { name: "Email me a code" }));
    expect(await screen.findByText("You can send a new code in 60s")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Send a new code" })).toBeNull();
    for (let i = 0; i < 60; i++) await tick();

    api.forgotPassword.mockResolvedValue({ challengeId: "ch_reset2", expiresInSeconds: 600 });
    await fireEvent.press(await screen.findByRole("button", { name: "Send a new code" }));
    expect(api.forgotPassword).toHaveBeenCalledTimes(2);
    expect(await screen.findByText(/^We\u2019ve sent a new code/)).toBeOnTheScreen();
    expect(screen.getByText("You can send a new code in 60s")).toBeOnTheScreen();

    api.verifyResetCode.mockResolvedValue({ resetToken: "tok_2", expiresInSeconds: 600 });
    await fireEvent.changeText(screen.getByLabelText("6-digit code"), "654321");
    expect(api.verifyResetCode).toHaveBeenCalledWith("ch_reset2", "654321");
  });
});
