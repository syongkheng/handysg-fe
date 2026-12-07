import type { Message } from "@/api/messages";
import { mergePage, withSent } from "./thread";

const m = (id: string): Message => ({ id, mine: false, body: id, at: "2026-12-06T10:00:00+08:00" });
const ids = (list: Message[]) => list.map((x) => x.id);

describe("a chat thread", () => {
  it("adds newer messages once", () => {
    const held = { canSend: true, messages: [m("a")] };
    expect(ids(mergePage(held, { canSend: true, replace: false, messages: [m("a"), m("b")] }).messages)).toEqual(["a", "b"]);
  });

  it("starts again when told to replace", () => {
    const held = { canSend: true, messages: [m("a")] };
    expect(mergePage(held, { canSend: false, replace: true, messages: [] })).toEqual({ canSend: false, messages: [] });
  });

  it("shows a sent message until a read returns it, without doubling", () => {
    const thread = { canSend: true, messages: [m("a")] };
    expect(ids(withSent(thread, [m("c")]))).toEqual(["a", "c"]);
    expect(ids(withSent({ canSend: true, messages: [m("a"), m("b"), m("c")] }, [m("c")]))).toEqual(["a", "b", "c"]);
  });
});
