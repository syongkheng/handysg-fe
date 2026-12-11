import { t } from "@/i18n";
import type { BannerContent } from "./bannerCopy";

/** How long a banner stays, and how long it must have been up before another one may replace it. */
export const BANNER_SHOW_MS = 5_000;
export const BANNER_MIN_SHOW_MS = 2_000;

export interface Banner {
  /** Changes whenever what's shown changes, so the timer starts over. */
  key: number;
  jobId: string;
  kind: string;
  content: BannerContent;
  /** New messages collapsed into this one. */
  count: number;
  shownAt: number;
}

export interface BannerState {
  current?: Banner;
  /** At most one waiting: the latest. */
  pending?: Banner;
  nextKey: number;
}

export type BannerAction =
  | {
      type: "offer";
      jobId: string;
      kind: string;
      content: BannerContent;
      now: number;
    }
  | { type: "dismiss"; now: number }
  | { type: "promote"; now: number };

export const initialBanners: BannerState = { nextKey: 1 };

/** "3 new messages" once repeats have been collapsed; otherwise the plain copy. */
export const bannerTitle = (
  b: Pick<Banner, "kind" | "count" | "content">,
): string =>
  b.kind === "MESSAGE" && b.count > 1
    ? t("app.newMessages", { count: String(b.count) })
    : b.content.title;

const sameThing = (a: Banner | undefined, jobId: string) => a?.jobId === jobId;

/**
 * One banner at a time. A repeat for the job on show replaces it (new messages are counted, anything
 * else says the newest thing) and restarts its timer. A different job replaces it too, unless it has
 * only just appeared: then it waits in the single pending slot (the latest wins, and repeats for the
 * pending job collapse the same way).
 */
export function bannersReducer(
  state: BannerState,
  action: BannerAction,
): BannerState {
  switch (action.type) {
    case "offer": {
      const { jobId, kind, content, now } = action;
      const fresh = (count: number, key: number): Banner => ({
        key,
        jobId,
        kind,
        content,
        count,
        shownAt: now,
      });
      const collapse = (old: Banner) =>
        old.kind === "MESSAGE" && kind === "MESSAGE" ? old.count + 1 : 1;
      const { current, pending } = state;
      if (!current)
        return {
          ...state,
          current: fresh(1, state.nextKey),
          nextKey: state.nextKey + 1,
        };
      if (sameThing(current, jobId))
        return {
          ...state,
          current: fresh(collapse(current), state.nextKey),
          nextKey: state.nextKey + 1,
        };
      if (now - current.shownAt >= BANNER_MIN_SHOW_MS)
        return {
          ...state,
          current: fresh(1, state.nextKey),
          pending: undefined,
          nextKey: state.nextKey + 1,
        };
      const count = sameThing(pending, jobId) ? collapse(pending!) : 1;
      return {
        ...state,
        pending: { ...fresh(count, state.nextKey), shownAt: now },
        nextKey: state.nextKey + 1,
      };
    }
    case "dismiss":
      return state.pending
        ? {
            ...state,
            current: { ...state.pending, shownAt: action.now },
            pending: undefined,
          }
        : { ...state, current: undefined };
    case "promote":
      return state.pending && state.current
        ? {
            ...state,
            current: { ...state.pending, shownAt: action.now },
            pending: undefined,
          }
        : state;
  }
}
