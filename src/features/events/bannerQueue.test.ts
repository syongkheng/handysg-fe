import {
  bannersReducer,
  bannerTitle,
  BANNER_MIN_SHOW_MS,
  initialBanners,
  type BannerAction,
  type BannerState,
} from "./bannerQueue";
import type { BannerContent } from "./bannerCopy";

const content = (title: string): BannerContent => ({
  title,
  icon: "message",
  needsYou: false,
  path: "/job/[id]",
});
const offer = (
  jobId: string,
  kind: string,
  now: number,
  title = kind,
): BannerAction => ({
  type: "offer",
  jobId,
  kind,
  content: content(title),
  now,
});
const run = (actions: BannerAction[], from: BannerState = initialBanners) =>
  actions.reduce(bannersReducer, from);

describe("banner queue", () => {
  it("shows the first one", () => {
    const s = run([offer("a", "MESSAGE", 0, "New message")]);
    expect(s.current).toMatchObject({ jobId: "a", count: 1 });
    expect(s.pending).toBeUndefined();
  });

  it("collapses repeated messages about one job into one, counted", () => {
    const s = run([
      offer("a", "MESSAGE", 0, "New message"),
      offer("a", "MESSAGE", 100),
      offer("a", "MESSAGE", 200),
    ]);
    expect(s.current?.count).toBe(3);
    expect(bannerTitle(s.current!)).toBe("3 new messages");
  });

  it("restarts the timer (new key) on a repeat, and says the newest step for other repeats", () => {
    const one = run([offer("a", "MESSAGE", 0)]);
    const two = run([offer("a", "MESSAGE", 100)], one);
    expect(two.current!.key).not.toBe(one.current!.key);
    const step = run([
      offer("a", "MESSAGE", 0),
      offer("a", "QUOTE_SENT", 100, "Quote to approve"),
    ]);
    expect(step.current).toMatchObject({ kind: "QUOTE_SENT", count: 1 });
    expect(bannerTitle(step.current!)).toBe("Quote to approve");
  });

  it("replaces, never stacks, once the current one has been up a moment", () => {
    const s = run([
      offer("a", "MESSAGE", 0),
      offer("b", "ACCEPTED", BANNER_MIN_SHOW_MS),
    ]);
    expect(s.current?.jobId).toBe("b");
    expect(s.pending).toBeUndefined();
  });

  it("holds one pending behind a banner that only just appeared; the latest wins, repeats collapse", () => {
    const s = run([
      offer("a", "MESSAGE", 0),
      offer("b", "MESSAGE", 100),
      offer("c", "ACCEPTED", 200),
    ]);
    expect(s.current?.jobId).toBe("a");
    expect(s.pending?.jobId).toBe("c");
    const t = run([
      offer("a", "MESSAGE", 0),
      offer("b", "MESSAGE", 100),
      offer("b", "MESSAGE", 200),
    ]);
    expect(t.pending?.count).toBe(2);
  });

  it("shows the pending one when promoted or when the current is dismissed", () => {
    const s = run([offer("a", "MESSAGE", 0), offer("b", "ACCEPTED", 100)]);
    expect(run([{ type: "promote", now: 2_000 }], s).current?.jobId).toBe("b");
    const d = run([{ type: "dismiss", now: 300 }], s);
    expect(d.current?.jobId).toBe("b");
    expect(d.pending).toBeUndefined();
    expect(run([{ type: "dismiss", now: 400 }], d).current).toBeUndefined();
  });

  it("promote does nothing without both", () => {
    expect(run([{ type: "promote", now: 1 }])).toEqual(initialBanners);
  });
});
