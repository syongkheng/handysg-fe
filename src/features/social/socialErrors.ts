import { ApiError } from "@/api/ApiError";
import type { SocialProvider } from "@/api/social";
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
