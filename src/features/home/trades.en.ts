/** The trades with their names always in English, for screens that are not translated yet (see `jobFormat.en.ts`). */
import { inEnglish } from "@/i18n";
import { TRADES as LIVE, type Trade } from "./trades";

export type { Trade, TradeId } from "./trades";
export const TRADES: readonly Trade[] = inEnglish(() => LIVE.map((t) => ({ ...t })));
