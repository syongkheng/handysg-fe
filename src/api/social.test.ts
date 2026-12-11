// The real request shapes (the route tests mock this module whole, which would hide them).
import { api } from "./client";

jest.mock("./client", () => ({ api: { get: jest.fn(), post: jest.fn(), delete: jest.fn() } }));

const { socialApi } = jest.requireActual("./social") as typeof import("./social");

describe("startDeletionSocial", () => {
  beforeEach(() => jest.clearAllMocks());
  it("sends an empty object when there is no social token (the emailed code is the proof)", async () => {
    await socialApi.startDeletionSocial(undefined, "access");
    expect(api.post).toHaveBeenCalledWith("/account/delete/start", {}, { token: "access" });
  });
  it("sends the fresh social token otherwise", async () => {
    const t = { provider: "google" as const, idToken: "x", nonce: "n" };
    await socialApi.startDeletionSocial(t, "access");
    expect(api.post).toHaveBeenCalledWith("/account/delete/start", t, { token: "access" });
  });
});
