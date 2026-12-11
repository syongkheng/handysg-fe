import { env } from "@/config/env";
import { t } from "@/i18n";
import { ApiError, CLIENT_ERROR } from "./ApiError";

/** Every backend response, success or failure, arrives as { code, status, data } (ControllerResponse). */
export interface ApiEnvelope<T> {
  code: number;
  status: string;
  data: T;
}

/** `data` on a 4xx (BaseException.toResponseMessage on the backend). */
interface ErrorBody {
  code: string;
  message: string;
  fieldName?: string;
  typeOfError?: string;
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RequestOptions {
  /** Sent as JSON, except a FormData (file uploads), which is sent as multipart. */
  body?: unknown;
  /** Defaults to 15 s (60 s for a FormData upload). Slow mobile networks are common; don't go much lower. */
  timeoutMs?: number;
  /** Lets a screen cancel the request when it unmounts. */
  signal?: AbortSignal;
  /** Overrides env.apiUrl (tests). */
  baseUrl?: string;
  /** Access token for endpoints that need a signed-in user (sent as a Bearer token). */
  token?: string | null;
}

export const DEFAULT_TIMEOUT_MS = 15_000;
/** Uploads carry files of several MB over mobile networks. */
export const UPLOAD_TIMEOUT_MS = 60_000;

/**
 * Renews the session when the access token has expired. SessionProvider registers it: given the
 * token that was turned down, it returns a fresh access token, or null if the session can't be
 * renewed (it then signs the user out). Kept here so every API call gets it without each screen
 * having to handle expiry.
 */
type SessionRecovery = (rejectedToken: string) => Promise<string | null>;
let recoverSession: SessionRecovery | null = null;

export function setSessionRecovery(fn: SessionRecovery | null): void {
  recoverSession = fn;
}

/**
 * Told when a signed-in call is turned down for the account's age (403 "dob_required" or
 * "under_age"), which can happen to a session that was already open. SessionProvider registers it.
 */
export type AgeGateCode = "dob_required" | "under_age";
type AgeGateListener = (token: string, code: AgeGateCode) => void;
let onAgeGate: AgeGateListener | null = null;

export function setAgeGateListener(fn: AgeGateListener | null): void {
  onAgeGate = fn;
}

const isAgeGateCode = (code: string): code is AgeGateCode => code === "dob_required" || code === "under_age";

const MESSAGES = {
  get network() {
    return t("common.net.network");
  },
  get timeout() {
    return t("common.net.timeout");
  },
  get badResponse() {
    return t("common.net.badResponse");
  },
};

const isErrorBody = (v: unknown): v is ErrorBody =>
  typeof v === "object" && v !== null && typeof (v as ErrorBody).code === "string" && typeof (v as ErrorBody).message === "string";

/**
 * Calls the HandySG API and returns the envelope's `data`. Any non-2xx answer, network failure
 * or timeout throws an ApiError with a message the UI can show as is.
 *
 *   const stats = await api.get<Connectivity>("/connectivity");
 */
export async function request<T>(method: HttpMethod, path: string, opts: RequestOptions = {}): Promise<T> {
  try {
    return await send<T>(method, path, opts);
  } catch (err) {
    // A signed-in call turned down with 401 (expired or no longer valid access token): renew the
    // session once and retry with the new token. Everything else, including the retry's own
    // failure, goes to the caller as is.
    if (!(err instanceof ApiError) || err.httpStatus !== 401 || !opts.token || !recoverSession) throw err;
    const fresh = await recoverSession(opts.token);
    if (!fresh) throw err;
    return send<T>(method, path, { ...opts, token: fresh });
  }
}

async function send<T>(method: HttpMethod, path: string, opts: RequestOptions): Promise<T> {
  const url = `${opts.baseUrl ?? env.apiUrl}${path.startsWith("/") ? path : `/${path}`}`;

  // fetch writes a multipart body's Content-Type itself (it carries the boundary), so we must not.
  const multipart = opts.body instanceof FormData;
  const json = opts.body !== undefined && !multipart;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, opts.timeoutMs ?? (multipart ? UPLOAD_TIMEOUT_MS : DEFAULT_TIMEOUT_MS));
  const onCallerAbort = () => controller.abort();
  opts.signal?.addEventListener("abort", onCallerAbort);
  // An already-aborted signal never fires "abort", so cancel up front instead of sending the request.
  if (opts.signal?.aborted) controller.abort();

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: {
        Accept: "application/json",
        ...(json ? { "Content-Type": "application/json" } : {}),
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      },
      body: multipart ? (opts.body as FormData) : json ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    // The caller cancelled on purpose: let it see the abort, not a fake network error.
    if (opts.signal?.aborted) throw err;
    if (timedOut) throw new ApiError(0, CLIENT_ERROR.timeout, MESSAGES.timeout);
    throw new ApiError(0, CLIENT_ERROR.network, MESSAGES.network);
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onCallerAbort);
  }

  let envelope: ApiEnvelope<unknown> | undefined;
  try {
    envelope = (await res.json()) as ApiEnvelope<unknown>;
  } catch {
    envelope = undefined;
  }

  if (res.ok) {
    if (!envelope || typeof envelope !== "object" || !("data" in envelope)) {
      throw new ApiError(res.status, CLIENT_ERROR.badResponse, MESSAGES.badResponse);
    }
    return envelope.data as T;
  }

  const data = envelope?.data;
  if (res.status === 403 && opts.token && isErrorBody(data) && isAgeGateCode(data.code)) onAgeGate?.(opts.token, data.code);
  if (isErrorBody(data)) throw new ApiError(res.status, data.code, data.message, data.fieldName, data.typeOfError);
  // 500s carry a generic, already user-safe string from the backend.
  if (res.status >= 500 && typeof data === "string" && data) throw new ApiError(res.status, CLIENT_ERROR.server, data);
  throw new ApiError(res.status, CLIENT_ERROR.badResponse, MESSAGES.badResponse);
}

/** Where a served file's link points: it's usually a path on our API, but a full web address is used as is. */
export function fileUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `${env.apiUrl}${url.startsWith("/") ? url : `/${url}`}`;
}

export const api = {
  get: <T>(path: string, opts?: Omit<RequestOptions, "body">) => request<T>("GET", path, opts),
  post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "body">) => request<T>("POST", path, { ...opts, body }),
  put: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "body">) => request<T>("PUT", path, { ...opts, body }),
  patch: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "body">) => request<T>("PATCH", path, { ...opts, body }),
  delete: <T>(path: string, opts?: Omit<RequestOptions, "body">) => request<T>("DELETE", path, opts),
};
