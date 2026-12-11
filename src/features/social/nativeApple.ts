import { Platform } from "react-native";
import { SocialError } from "./errors";

type Apple = typeof import("expo-apple-authentication");

/**
 * Sign in with Apple is iOS only (expo-apple-authentication has no Android or web support). The module is
 * required lazily so Android, the web and tests never touch it.
 */
let loaded: Apple | null | undefined;
export function appleModule(): Apple | null {
  if (Platform.OS !== "ios") return null;
  if (loaded === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy on purpose: Expo Go and the web don't have the native module
      loaded = require("expo-apple-authentication") as Apple;
    } catch {
      loaded = null;
    }
  }
  return loaded;
}

export async function nativeAppleSupported(): Promise<boolean> {
  const m = appleModule();
  if (!m) return false;
  try {
    return await m.isAvailableAsync();
  } catch {
    return false;
  }
}

/**
 * Asks Apple for an identity token. Only the email scope is requested (never the name). The nonce goes
 * in as it is: the API accepts it raw or as its SHA-256 in hex, whichever ends up in the token.
 */
export async function nativeAppleToken(nonce: string): Promise<string | null> {
  const m = appleModule();
  if (!m) throw new SocialError("unavailable");
  try {
    const cred = await m.signInAsync({ requestedScopes: [m.AppleAuthenticationScope.EMAIL], nonce });
    if (!cred.identityToken) throw new SocialError("failed");
    return cred.identityToken;
  } catch (e) {
    if (e instanceof SocialError) throw e;
    const code = (e as { code?: unknown } | null)?.code;
    if (code === "ERR_REQUEST_CANCELED") return null;
    if (code === "ERR_REQUEST_NOT_HANDLED" || code === "ERR_REQUEST_NOT_INTERACTIVE") throw new SocialError("unavailable");
    throw new SocialError("failed");
  }
}
