import { ApiError } from "@/api/ApiError";
import type { SupportCategory, SupportRequest, SupportStatus } from "@/api/support";
import { authErrorMessage } from "@/features/auth/authErrors";
import { t } from "@/i18n";

export const categoryLabel = (c: SupportCategory): string => t(`support.cat.${c}` as "support.cat.OTHER");

/** A status the app doesn't know (a newer server) reads as Open. */
export const statusLabel = (s: SupportStatus): string => (s === "REPLIED" || s === "CLOSED" ? t(`support.status.${s}` as "support.status.OPEN") : t("support.status.OPEN"));

/** A request is closed to new messages once closed; `closedBy` says who did it. */
export const isClosed = (r: Pick<SupportRequest, "status">): boolean => r.status === "CLOSED";

/** A send or close that the server refused because the request changed under us: the page reloads it. */
export const isClosedError = (e: unknown): boolean => e instanceof ApiError && e.httpStatus === 409 && e.code === "support_closed";

/** What went wrong, in plain words (a 429 gets the shared "too many attempts" wording). */
export function supportErrorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.httpStatus === 409 && e.code === "support_closed") return t("support.err.closed");
    if (e.httpStatus === 409 && e.code === "too_many_open_requests") return t("support.err.tooMany");
    if (e.httpStatus === 404) return t("support.err.notFound");
  }
  return authErrorMessage(e);
}
