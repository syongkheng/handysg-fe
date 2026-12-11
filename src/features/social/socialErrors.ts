import { ApiError } from "@/api/ApiError";
import type { Providers, SocialProvider } from "@/api/social";
import { authErrorMessage } from "@/features/auth/authErrors";
import { t } from "@/i18n";
import { SocialError } from "./errors";

export const providerName = (p: SocialProvider): string => t(p === "google" ? "social.provider.google" : "social.provider.apple");

/**
 * A calm message for anything that went wrong with a social sign-in. It never says why a token was
 * refused, and a cancelled sheet is not an error at all (no message).
 */
export function socialErrorMessage(e: unknown, provider: SocialProvider): string {
  const name = providerName(provider);
  if (e instanceof SocialError) return e.kind === "unavailable" ? t("social.unavailable", { provider: name }) : t("social.failed", { provider: name });
  if (e instanceof ApiError) {
    if (e.code === "social_token_invalid") return t("social.failed", { provider: name });
    if (e.code === "social_disabled") return t("social.unavailable", { provider: name });
  }
  return authErrorMessage(e);
}

/** "Google", "Apple" or "Google or Apple": only the providers this device can actually use. */
export function usableNames(p: Providers): string {
  if (p.google && p.apple) return t("social.eitherProvider", { a: providerName("google"), b: providerName("apple") });
  return providerName(p.google ? "google" : "apple");
}
