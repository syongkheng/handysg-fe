/**
 * Why getting a Google or Apple token failed, without anything the provider said (no token, no account,
 * no message): "unavailable" the sign-in can't run here (no Play Services, no native module, not set up),
 * "failed" anything else the provider reported. Cancelling is not an error: it resolves to null.
 */
export class SocialError extends Error {
  constructor(public readonly kind: "unavailable" | "failed") {
    super(kind);
    this.name = "SocialError";
  }
}
