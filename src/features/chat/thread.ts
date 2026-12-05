import type { Message, MessagePage } from "@/api/messages";

export interface Thread {
  canSend: boolean;
  /** As read from the server, oldest first. Its last id is where the next read starts. */
  messages: Message[];
}

/** Adds an answer to what's held: the whole thread again, or just the newer messages (never twice). */
export function mergePage(held: Thread | undefined, page: MessagePage): Thread {
  if (page.replace || !held) return { canSend: page.canSend, messages: page.messages };
  const seen = new Set(held.messages.map((m) => m.id));
  return { canSend: page.canSend, messages: [...held.messages, ...page.messages.filter((m) => !seen.has(m.id))] };
}

/**
 * What's on screen: the thread as read, then messages just sent that no read has returned yet. A
 * sent message never moves where the next read starts, or one that arrived just before it would be
 * skipped.
 */
export function withSent(thread: Thread, sent: Message[]): Message[] {
  const seen = new Set(thread.messages.map((m) => m.id));
  return [...thread.messages, ...sent.filter((m) => !seen.has(m.id))];
}
