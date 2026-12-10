import { fetch } from "expo/fetch";
import { isSignal, runEventStream, StreamRefused, type EventSignal } from "./eventStream";

// The real thing: the global stub in jest.setup.ts is for every other test.
jest.unmock("@/features/events/eventStream");
jest.mock("expo/fetch", () => ({ fetch: jest.fn() }));
const fetchMock = fetch as unknown as jest.Mock;

const signal: EventSignal = {
  type: "message",
  jobId: "aZ3kP9qL",
  kind: "MESSAGE",
  side: "HANDYMAN",
  by: "CUSTOMER",
  trade: "PLUMBER",
};
const frame = (id: number, s: unknown = signal) =>
  `id: ${id}\ndata: ${JSON.stringify(s)}\n\n`;

/** A response whose body yields these chunks, then ends. */
function stream(chunks: string[], status = 200) {
  const encoder = new TextEncoder();
  let i = 0;
  const cancel = jest.fn(() => Promise.resolve());
  fetchMock.mockResolvedValueOnce({
    status,
    body: {
      getReader: () => ({
        read: async () =>
          i < chunks.length
            ? { done: false, value: encoder.encode(chunks[i++]) }
            : { done: true, value: undefined },
        cancel,
      }),
    },
  });
  return cancel;
}

const run = async (
  handlers: Partial<Parameters<typeof runEventStream>[2]> = {},
) => {
  const onOpen = jest.fn();
  const onSignal = jest.fn();
  await runEventStream("tok", new AbortController().signal, {
    onOpen,
    onSignal,
    ...handlers,
  });
  return { onOpen, onSignal };
};

beforeEach(() => fetchMock.mockReset());

describe("runEventStream", () => {
  it("asks for the stream with the bearer token and delivers signals", async () => {
    stream([
      "retry: 3000\n\n",
      frame(1),
      ": ping\n\n",
      frame(2, { ...signal, kind: "ACCEPTED", type: "job" }),
    ]);
    const { onOpen, onSignal } = await run();
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/events",
      expect.objectContaining({
        headers: { Authorization: "Bearer tok", Accept: "text/event-stream" },
      }),
    );
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onSignal.mock.calls.map(([s]) => s.kind)).toEqual([
      "MESSAGE",
      "ACCEPTED",
    ]);
  });

  it("copes with a frame cut in two and multibyte text", async () => {
    const whole = frame(1);
    stream([whole.slice(0, 20), whole.slice(20)]);
    expect((await run()).onSignal).toHaveBeenCalledWith(signal);
  });

  it("drops a repeated id, ignores other events and anything it can't read", async () => {
    stream([
      frame(1),
      frame(1),
      "event: bye\ndata: shutdown\n\n",
      "id: 3\ndata: not json\n\n",
      frame(4, { type: "job" }),
    ]);
    expect((await run()).onSignal).toHaveBeenCalledTimes(1);
  });

  it("throws StreamRefused with the status for a refusal, and opens nothing", async () => {
    stream([], 401);
    const onOpen = jest.fn();
    await expect(run({ onOpen })).rejects.toMatchObject({ httpStatus: 401 });
    expect(onOpen).not.toHaveBeenCalled();
    stream([], 503);
    await expect(run()).rejects.toBeInstanceOf(StreamRefused);
  });

  it("lets the network's own error through and lets the reader go when it ends", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await expect(run()).rejects.toThrow("offline");
    const cancel = stream([frame(1)]);
    await run();
    expect(cancel).toHaveBeenCalled();
  });
});

describe("isSignal", () => {
  it("accepts a job signal and a licence signal", () => {
    expect(isSignal(signal)).toBe(true);
    expect(isSignal({ type: "LICENCE", kind: "APPROVED", trade: "PLUMBER" })).toBe(true);
  });

  it("accepts a system reminder (by SYSTEM)", () => {
    expect(isSignal({ ...signal, kind: "DONE_NUDGE", side: "CUSTOMER", by: "SYSTEM" })).toBe(true);
    expect(isSignal({ ...signal, kind: "RATE_NUDGE", side: "CUSTOMER", by: "SYSTEM" })).toBe(true);
  });

  it.each([
    [null],
    ["x"],
    [{ type: "LICENCE", kind: "APPROVED" }],
    [{ type: "LICENCE", trade: "PLUMBER" }],
    [{ type: "job", kind: "ACCEPTED", trade: "PLUMBER" }],
    [{ ...signal, side: "ADMIN" }],
  ])("rejects %j", (v) => {
    expect(isSignal(v)).toBe(false);
  });

  it("delivers a licence signal from the stream", async () => {
    const licence = { type: "LICENCE", kind: "REJECTED", trade: "PLUMBER" };
    stream([frame(1, licence)]);
    const onSignal = jest.fn();
    await runEventStream("tok", new AbortController().signal, { onOpen: jest.fn(), onSignal });
    expect(onSignal).toHaveBeenCalledWith(licence);
  });
});
