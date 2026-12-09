import { TRADES } from "@/features/home/trades";
import { draftStorage } from "./draftStorage";

/** What is kept of an unfinished booking: the words and the chosen saved address. Never the day, time or photos. */
export interface BookingDraft {
  description: string;
  addressId?: string;
}

// One draft per person and trade, so a different account on the same phone never sees it.
const key = (userId: string, trade: string) => `handysg.bookingDraft.${userId}.${trade.toLowerCase()}`;

/**
 * The booking in progress, kept on the phone. It holds what the customer typed, so it is never logged,
 * and every failure is treated as "no draft": it only saves typing, it must never get in the way of booking.
 */
export const bookingDraft = {
  async load(userId: string, trade: string): Promise<BookingDraft | undefined> {
    try {
      const raw = await draftStorage.get(key(userId, trade));
      if (!raw) return undefined;
      const value: unknown = JSON.parse(raw);
      if (typeof value !== "object" || value === null) return undefined;
      const { description, addressId } = value as Record<string, unknown>;
      if (typeof description !== "string" || !description.trim()) return undefined;
      return { description, addressId: typeof addressId === "string" ? addressId : undefined };
    } catch {
      return undefined;
    }
  },
  async save(userId: string, trade: string, draft: BookingDraft): Promise<void> {
    try {
      await draftStorage.set(key(userId, trade), JSON.stringify({ description: draft.description, addressId: draft.addressId }));
    } catch {
      // Best effort: the booking itself carries on.
    }
  },
  async clear(userId: string, trade: string): Promise<void> {
    await draftStorage.remove(key(userId, trade)).catch(() => {});
  },
  /** Every trade's draft for one person: on sign-out and account deletion. */
  async clearAll(userId: string): Promise<void> {
    await Promise.all(TRADES.map((t) => this.clear(userId, t.id)));
  },
};
