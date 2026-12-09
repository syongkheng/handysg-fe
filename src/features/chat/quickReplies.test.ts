import { MESSAGE_MAX } from "@/api/messages";
import { QUICK_REPLIES, withReply } from "./quickReplies";

describe("withReply", () => {
  it("starts an empty draft with the reply", () => {
    expect(withReply("", "On my way")).toBe("On my way");
    expect(withReply("   ", "On my way")).toBe("On my way");
  });
  it("adds to a draft after one space", () => {
    expect(withReply("Hi", "On my way")).toBe("Hi On my way");
    expect(withReply("Hi  ", "On my way")).toBe("Hi On my way");
  });
  it("leaves the draft alone when the reply wouldn't fit", () => {
    const full = "a".repeat(MESSAGE_MAX - 3);
    expect(withReply(full, "On my way")).toBe(full);
  });
});

describe("QUICK_REPLIES", () => {
  it("never invites sharing a number, an address or a place", () => {
    for (const text of Object.values(QUICK_REPLIES).flat()) expect(text).not.toMatch(/phone|number|call|whatsapp|address|lobby|unit|block/i);
  });
});
