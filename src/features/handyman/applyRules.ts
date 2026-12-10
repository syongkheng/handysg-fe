import { ApiError } from "@/api/ApiError";
import type { HandymanApplication, LicenceType } from "@/api/handyman";
import { authErrorMessage } from "@/features/auth/authErrors";
import { TRADES, type Trade, type TradeId } from "@/features/home/trades.en";
import { countLetters } from "./letters";
import { licenceOf, renewalOf } from "./tradeLicences";
import { FILE_MESSAGES } from "./licenceFile";

/** Which licence each trade needs (the backend's LICENCE_TYPE_BY_TRADE). Locksmiths have none. */
export const LICENCE_BY_TRADE: Record<TradeId, LicenceType> = { PLUMBER: "PUB", ELECTRICIAN: "EMA", LOCKSMITH: "NONE" };

/**
 * Why a trade can't be applied for now, in words for its card; undefined if it can: never applied
 * for, or the server says they may apply again.
 */
export function closedReason(applications: readonly HandymanApplication[], trade: TradeId): string | undefined {
  if (applications.some((a) => a.suspended)) return "Not available while your handyman access is suspended";
  const a = licenceOf(applications, trade);
  if (!a || a.canReapply) return undefined;
  if (a.renewalPending) return "Renewal already in progress";
  if (a.status === "PENDING") return "Application already in progress";
  if (a.status === "APPROVED") return "Already approved";
  // Rejected or expired, yet not allowed to try again (a suspended profile).
  return "You can’t apply for this trade at the moment";
}

/**
 * Why a licence can't be renewed now; undefined if it can: the server says `canRenew` on the approved
 * licence, or a rejected renewal may be sent again. The server enforces the window; this only decides what is offered.
 */
export function renewClosedReason(applications: readonly HandymanApplication[], trade: TradeId): string | undefined {
  if (applications.some((a) => a.suspended)) return "Not available while your handyman access is suspended";
  const main = licenceOf(applications, trade);
  if (main?.renewalPending) return "Renewal already in progress";
  if (main?.canRenew || renewalOf(applications, trade)?.canReapply) return undefined;
  return "You can’t renew this licence yet";
}

/** The trades that can be applied for now. */
export function openTrades(applications: readonly HandymanApplication[]): Trade[] {
  return TRADES.filter((t) => !closedReason(applications, t.id));
}

/** The backend's LICENCE_NO_MAX_LENGTH. */
export const LICENCE_NO_MAX = 64;

/** The backend's REAL_NAME_MIN_LENGTH and REAL_NAME_MAX_LENGTH, in characters. */
export const REAL_NAME_MIN = 2;
export const REAL_NAME_MAX = 100;
/**
 * Characters a name may not hold: controls, line breaks, text-direction overrides, broken surrogate
 * pairs, and invisible or formatting characters (zero-width space, soft hyphen, BOM, blank fillers,
 * tags). Zero-width joiner and non-joiner (U+200C, U+200D) and variation selectors are left alone:
 * real names in several scripts need them.
 * The backend refuses the same (Handyman.validator.ts).
 */
const NOT_IN_A_NAME = /[\u0000-\u001F\u007F-\u009F\u00AD\u034F\u0600-\u0605\u061C\u06DD\u070F\u0890\u0891\u08E2\u115F\u1160\u17B4\u17B5\u200B\u200E\u200F\u2028-\u202E\u2060-\u206F\u2800\u3164\uD800-\uDFFF\uFEFF\uFFA0\uFFF0-\uFFFB\u{110BD}\u{110CD}\u{13430}-\u{1343F}\u{1BCA0}-\u{1BCA3}\u{1D173}-\u{1D17A}\u{E0000}-\u{E007F}]/u;

/** What's wrong with the form: under a field, or `form` for the notice above the button. */
export interface ApplyErrors {
  trade?: string;
  realName?: string;
  licenceNo?: string;
  licenceFile?: string;
  form?: string;
}

const CHOOSE_TRADE = "Choose a trade.";
const ENTER_NAME = "Enter your full name.";
const NAME_LENGTH = `Use ${REAL_NAME_MIN} to ${REAL_NAME_MAX} characters.`;
const NAME_CHARACTERS = "That name has characters that can’t be used. Type it again.";
const NAME_LETTERS = `Enter your full name, with at least ${REAL_NAME_MIN} letters.`;

function nameProblem(realName: string): string | undefined {
  const name = realName.trim();
  if (!name) return ENTER_NAME;
  if (NOT_IN_A_NAME.test(name)) return NAME_CHARACTERS;
  const length = [...name].length;
  if (length < REAL_NAME_MIN || length > REAL_NAME_MAX) return NAME_LENGTH;
  return countLetters(name) < REAL_NAME_MIN ? NAME_LETTERS : undefined;
}

const enterNumber = (licence: LicenceType) => `Enter your ${licence} licence number.`;
const NUMBER_TOO_LONG = `Use ${LICENCE_NO_MAX} characters or fewer.`;

/** Checks the form before anything is sent. An empty result means it can go. */
export function checkApplication(trade: TradeId | undefined, realName: string, licenceNo: string, hasFile: boolean): ApplyErrors {
  if (!trade) return { trade: CHOOSE_TRADE };
  const licence = LICENCE_BY_TRADE[trade];
  const errors: ApplyErrors = {};
  const name = nameProblem(realName);
  if (name) errors.realName = name;
  if (licence === "NONE") return errors;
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
  if (e.fieldName === "realName") {
    if (e.typeOfError === "mandatory") return { realName: ENTER_NAME };
    return { realName: e.typeOfError === "length" ? NAME_LENGTH : NAME_CHARACTERS };
  }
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
