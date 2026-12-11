import { ApiError } from "@/api/ApiError";
import type { CustomerJob } from "@/api/jobs";
import type { Favourite } from "@/api/favourites";
import { authErrorMessage } from "@/features/auth/authErrors";
import { tradeName } from "@/features/jobs/jobFormat";
import { offerRating } from "@/features/offers/offerText";
import { t } from "@/i18n";

/**
 * Favourites are on for this job when the server sends the flags on a completed job (they are absent with the
 * flag off or on an older server: then the app shows nothing about favourites). A handyman who can't work now
 * comes as neither, so nothing is shown for them either.
 */
export const favouritesOn = (job: Pick<CustomerJob, "status" | "canFavourite" | "isFavourite">): boolean =>
  job.status === "COMPLETED" && (job.canFavourite === true || job.isFavourite === true);

/** "Plumber", or "Plumber · Electrician". */
export const favouriteTrades = (f: Pick<Favourite, "trades">): string => f.trades.map((x) => tradeName(x)).join(" · ");

/** "4.6 (12 ratings)" or "New": same wording as an offer's rating. */
export const favouriteRating = (f: Pick<Favourite, "ratingAvg" | "ratingCount">): string => offerRating({ average: f.ratingAvg, count: f.ratingCount });

/**
 * What went wrong saving or removing, in plain words. A 404 is always "Not available right now": the server
 * gives no reason on purpose, and neither do we.
 */
export function favouriteErrorMessage(e: unknown): string {
  if (e instanceof ApiError && e.httpStatus === 404) return t("favs.unavailable");
  if (e instanceof ApiError && e.httpStatus === 409 && e.code === "too_many_favourites") return t("favs.tooMany");
  return authErrorMessage(e);
}
