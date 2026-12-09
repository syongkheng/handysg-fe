import { createSseParser, type SseMessage } from "./sse";

function parse(chunks: string[]): SseMessage[] {
  const out: SseMessage[] = [];
  const parser = createSseParser((m) => out.push(m));
  chunks.forEach((c) => parser.push(c));
  return out;
}

describe("SSE parser", () => {
  it("reads several events from one chunk", () => {
    expect(parse(['id: 1\ndata: {"a":1}\n\nid: 2\ndata: two\n\n'])).toEqual([
      { event: "message", data: '{"a":1}', id: "1" },
      { event: "message", data: "two", id: "2" },
    ]);
  });

  it("handles chunks split anywhere, even inside a field name", () => {
    const text = "retry: 3000\n\nid: 7\nevent: bye\ndata: shutdown\n\n";
    for (let cut = 1; cut < text.length; cut++) {
      expect(parse([text.slice(0, cut), text.slice(cut)])).toEqual([
        { event: "bye", data: "shutdown", id: "7" },
      ]);
    }
    expect(parse(text.split(""))).toEqual([
      { event: "bye", data: "shutdown", id: "7" },
    ]);
  });

  it("handles CRLF, a bare CR, and a CRLF cut between the CR and the LF", () => {
    expect(parse(["data: a\r\n\r\ndata: b\r\r"])).toEqual([
      { event: "message", data: "a", id: undefined },
      { event: "message", data: "b", id: undefined },
    ]);
    expect(
      parse(["data: a\r", "\n\r", "\ndata: b\n\n"]).map((m) => m.data),
    ).toEqual(["a", "b"]);
  });

  it("ignores comments (heartbeats) and retry, and drops an event with no data", () => {
    expect(
      parse([
        ": ping\n\n",
        "retry: 3000\n\n",
        "event: x\n\n",
        ": ping\n\ndata: ok\n\n",
      ]),
    ).toEqual([{ event: "message", data: "ok", id: undefined }]);
  });

  it("joins several data lines and strips one leading space", () => {
    expect(parse(["data: one\ndata:  two\ndata\n\n"])[0].data).toBe(
      "one\n two\n",
    );
  });

  it("keeps the last id for later events, and does not emit half an event", () => {
    expect(parse(["id: 1\ndata: a\n\ndata: b\n\n"]).map((m) => m.id)).toEqual([
      "1",
      "1",
    ]);
    expect(parse(["data: unfinished\n"])).toEqual([]);
  });
});
