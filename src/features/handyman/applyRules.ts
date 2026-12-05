import { ApiError } from "@/api/ApiError";
import type { HandymanApplication, LicenceType } from "@/api/handyman";
import { authErrorMessage } from "@/features/auth/authErrors";
import { TRADES, type Trade, type TradeId } from "@/features/home/trades";
import { FILE_MESSAGES } from "./licenceFile";

/** Which licence each trade needs (the backend's LICENCE_TYPE_BY_TRADE). Locksmiths have none. */
export const LICENCE_BY_TRADE: Record<TradeId, LicenceType> = { PLUMBER: "PUB", ELECTRICIAN: "EMA", LOCKSMITH: "NONE" };

/**
 * Why a trade can't be applied for now, in words for its card; undefined if it can: never applied
 * for, or the server says they may apply again.
 */
export function closedReason(applications: readonly HandymanApplication[], trade: TradeId): string | undefined {
  const a = applications.find((x) => x.trade === trade);
  if (!a || a.canReapply) return undefined;
  if (a.status === "PENDING") return "Application already in progress";
  if (a.status === "APPROVED") return "Already approved";
  // Rejected or expired, yet not allowed to try again (a suspended profile).
  return "You can’t apply for this trade at the moment";
}

/** The trades that can be applied for now. */
export function openTrades(applications: readonly HandymanApplication[]): Trade[] {
  return TRADES.filter((t) => !closedReason(applications, t.id));
}

/** The backend's LICENCE_NO_MAX_LENGTH. */
export const LICENCE_NO_MAX = 64;

/** What's wrong with the form: under a field, or `form` for the notice above the button. */
export interface ApplyErrors {
  trade?: string;
  licenceNo?: string;
  licenceFile?: string;
  form?: string;
}

const CHOOSE_TRADE = "Choose a trade.";
const enterNumber = (licence: LicenceType) => `Enter your ${licence} licence number.`;
const NUMBER_TOO_LONG = `Use ${LICENCE_NO_MAX} characters or fewer.`;

/** Checks the form before anything is sent. An empty result means it can go. */
export function checkApplication(trade: TradeId | undefined, licenceNo: string, hasFile: boolean): ApplyErrors {
  if (!trade) return { trade: CHOOSE_TRADE };
  const licence = LICENCE_BY_TRADE[trade];
  if (licence === "NONE") return {};
  const errors: ApplyErrors = {};
  const number = licenceNo.trim();
  if (!number) errors.licenceNo = enterNumber(licence);
  else if (number.length > LICENCE_NO_MAX) errors.licenceNo = NUMBER_TOO_LONG;
  if (!hasFile) errors.licenceFile = FILE_MESSAGES.missing;
  return errors;
}

/**
 * Where a failed submission is reported. The server's field messages ("Invalid length - licenceNo")
 * aren't written for users, so they're replaced; its other messages are shown as they are.
 */
export function applyErrors(e: unknown, trade: TradeId): ApplyErrors {
  if (!(e instanceof ApiError)) return { form: authErrorMessage(e) };
  const licence = LICENCE_BY_TRADE[trade];
  if (e.fieldName === "trade") return { trade: CHOOSE_TRADE };
  if (e.fieldName === "licenceNo" && licence !== "NONE") {
    if (e.typeOfError === "mandatory") return { licenceNo: enterNumber(licence) };
    if (e.typeOfError === "length") return { licenceNo: NUMBER_TOO_LONG };
    return { licenceNo: "Check your licence number." };
  }
  if (e.fieldName === "licenceFile" && licence !== "NONE") {
    if (e.typeOfError === "mandatory") return { licenceFile: FILE_MESSAGES.missing };
    if (e.typeOfError === "length") return { licenceFile: FILE_MESSAGES.tooBig };
    return { licenceFile: FILE_MESSAGES.type };
  }
  if (e.code.startsWith("invalid_request")) return { form: "HandySG couldn’t accept your application. Check your details and try again." };
  if (e.code === "forbidden_access") return { form: "Only customer accounts can apply to be a handyman." };
  return { form: authErrorMessage(e) };
}
