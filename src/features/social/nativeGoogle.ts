import { Platform } from "react-native";
import { env } from "@/config/env";
import { SocialError } from "./errors";

type OneTap = typeof import("react-native-nitro-google-signin");

/**
 * The native Google module is only in a development or release build made after it was added: Expo Go and
 * the web don't have it, and requiring it there throws. So it is required lazily, once, and a failure just
 * means "not available" (the button is then hidden).
 */
let loaded: OneTap | null | undefined;
function lib(): OneTap | null {
  if (Platform.OS === "web") return null;
  if (loaded === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy on purpose: Expo Go and the web don't have the native module
      loaded = require("react-native-nitro-google-signin") as OneTap;
    } catch {
      loaded = null;
    }
  }
  return loaded;
}

/** Can the native Google sign-in run here? Needs the module and the web client ID (on iOS, the iOS one too). */
export function nativeGoogleSupported(): boolean {
  if (!lib() || !env.social.googleWebClientId) return false;
  return Platform.OS !== "ios" || !!env.social.googleIosClientId;
}

/** Asks Google for an ID token that carries `nonce`. Null when the person closes the sheet. */
export async function nativeGoogleToken(nonce: string): Promise<string | null> {
  const m = lib();
  if (!m || !env.social.googleWebClientId) throw new SocialError("unavailable");
  try {
    m.GoogleOneTapSignIn.configure({ webClientId: env.social.googleWebClientId, iosClientId: env.social.googleIosClientId ?? null, nonce });
    const res = await m.GoogleOneTapSignIn.presentExplicitSignIn();
    if (res.type === "cancelled" || res.type === "noSavedCredentialFound") return null;
    const token = res.data?.idToken;
    if (!token) throw new SocialError("failed");
    return token;
  } catch (e) {
    if (e instanceof SocialError) throw e;
    const code = (e as { code?: unknown } | null)?.code;
    if (code === m.statusCodes.SIGN_IN_CANCELLED) return null;
    if (code === m.statusCodes.PLAY_SERVICES_NOT_AVAILABLE || code === m.statusCodes.DEVELOPER_ERROR) throw new SocialError("unavailable");
    throw new SocialError("failed");
  }
}
