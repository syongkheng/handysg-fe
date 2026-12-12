import { fetch } from "expo/fetch";
import { env } from "@/config/env";
import { createSseParser } from "./sse";

/**
 * What the server says happened. Signals only: never text, names, addresses or amounts. The app
 * fetches the real data through the normal endpoints. Mirrors backend/src/events/EventHub.ts.
 */
export interface JobSignal {
  type: "message" | "job" | "notice";
  jobId: string;
  /** The notice type: MESSAGE, ACCEPTED, QUOTE_SENT… A newer server may send one this app doesn't know. */
  kind: string;
  /** My side of the job. */
  side: "CUSTOMER" | "HANDYMAN";
  /** Who did it. Never me. */
  by: "CUSTOMER" | "HANDYMAN" | "SYSTEM";
  trade: string;
  /** A message before anyone was chosen: which offer's chat it is in (a public id; no content). */
  offerId?: string;
}

/** About one of my licences (approved, not approved…): no job, side or who did it. */
export interface LicenceSignal {
  type: "LICENCE";
  /** The licence notice type: APPROVED, REJECTED, REMINDER_7… A newer server may send one this app doesn't know. */
  kind: string;
  trade: string;
}

/** About one of my membership tiers (it changed, or may soon): only which side. Never a tier, count or name. */
export interface MembershipSignal {
  type: "MEMBERSHIP";
  /** The notice type: TIER_UP, TIER_DOWN_WARNING_7… A newer server may send one this app doesn't know. */
  kind: string;
  role: "CUSTOMER" | "HANDYMAN";
}

/** About one of my support requests (staff replied or closed it): only which request. Never text, category or job. */
export interface SupportSignal {
  type: "SUPPORT";
  /** The notice type: SUPPORT_REPLY, SUPPORT_CLOSED. A newer server may send one this app doesn't know. */
  kind: string;
  requestId: string;
}

export type EventSignal = JobSignal | LicenceSignal | MembershipSignal | SupportSignal;

export const isLicenceSignal = (s: EventSignal): s is LicenceSignal => s.type === "LICENCE";
export const isMembershipSignal = (s: EventSignal): s is MembershipSignal => s.type === "MEMBERSHIP";
/** A signal about a job (it has a job id, a side and who did it). Narrow with this before reading `jobId`, `side` or `by`. */
export const isSupportSignal = (s: EventSignal): s is SupportSignal => s.type === "SUPPORT";
export const isJobSignal = (s: EventSignal): s is JobSignal => !isLicenceSignal(s) && !isMembershipSignal(s) && !isSupportSignal(s);

/** The server refused the stream (401: the access token ran out). */
export class StreamRefused extends Error {
  constructor(readonly httpStatus: number) {
    super(`Stream refused (${httpStatus})`);
  }
}

export interface StreamHandlers {
  /** The stream is open: the server has accepted the token. */
  onOpen: () => void;
  onSignal: (signal: EventSignal) => void;
}

export const isSignal = (v: unknown): v is EventSignal => {
  const s = v as (Partial<JobSignal> & { type?: string }) | null;
  if (!s || typeof s !== "object" || typeof s.type !== "string") return false;
  if ((s.type as string) === "LICENCE") return typeof s.kind === "string" && typeof s.trade === "string";
  if ((s.type as string) === "MEMBERSHIP") return typeof s.kind === "string" && ((s as { role?: unknown }).role === "CUSTOMER" || (s as { role?: unknown }).role === "HANDYMAN");
  if ((s.type as string) === "SUPPORT") return typeof s.kind === "string" && typeof (s as { requestId?: unknown }).requestId === "string";
  return (
    typeof s.jobId === "string" &&
    typeof s.kind === "string" &&
    (s.side === "CUSTOMER" || s.side === "HANDYMAN") &&
    typeof s.by === "string" &&
    typeof s.trade === "string"
  );
};

/**
 * Opens GET /events and reads it until it ends (the server closed it, the connection broke, or
 * `signal` aborted). Resolves when it ends cleanly; throws StreamRefused for a non-200 answer or
 * the network's own error. The caller decides when to reconnect. `expo/fetch` streams the body on
 * iOS, Android and web (Expo SDK 58 docs).
 */
export async function runEventStream(
  token: string,
  signal: AbortSignal,
  handlers: StreamHandlers,
): Promise<void> {
  const res = await fetch(`${env.apiUrl}/events`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
    signal,
  });
  if (res.status !== 200) throw new StreamRefused(res.status);
  if (!res.body) throw new StreamRefused(0);
  handlers.onOpen();
  // Ids restart when the server does, and each stream is its own: only repeats within this one are dropped.
  let lastId = 0;
  const parser = createSseParser((m) => {
    if (m.event !== "message") return;
    const id = m.id ? Number(m.id) : NaN;
    if (Number.isFinite(id)) {
      if (id <= lastId) return;
      lastId = id;
    }
    try {
      const parsed: unknown = JSON.parse(m.data);
      if (isSignal(parsed)) handlers.onSignal(parsed);
    } catch {
      // Not a signal this app understands: ignore it.
    }
  });
  const decoder = new TextDecoder();
  const reader = res.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      parser.push(decoder.decode(value, { stream: true }));
    }
  } finally {
    reader.cancel().catch(() => undefined);
  }
}
