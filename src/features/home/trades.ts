import type { IconName } from "@/components/Icon";
import { t } from "@/i18n";
import type { ThemeColors } from "@/theme";

/** Matches the backend's TRADES (tb_technician.ts). */
export type TradeId = "PLUMBER" | "ELECTRICIAN" | "LOCKSMITH";

export interface Trade {
  id: TradeId;
  name: string;
  /** For sentences: "book a plumber", "book an electrician". */
  withArticle: string;
  /** One short line under the name on the home tile (it never wraps). */
  blurb: string;
  icon: IconName;
  /** Glyph and chip colours (color-cat-*). */
  glyph: keyof ThemeColors;
  chip: keyof ThemeColors;
}

/**
 * Name, article form and blurb are read in the current language each time (getters), so every screen
 * that lists trades shows the right language once it redraws.
 */
function trade(id: TradeId, icon: IconName, glyph: keyof ThemeColors, chip: keyof ThemeColors): Trade {
  return {
    id,
    get name() {
      return t(`trade.${id}`);
    },
    get withArticle() {
      return t(`trade.a.${id}`);
    },
    get blurb() {
      return t(`trade.blurb.${id}`);
    },
    icon,
    glyph,
    chip,
  };
}

export const TRADES: readonly Trade[] = [
  trade("PLUMBER", "drop", "catPlumber", "catPlumberBg"),
  trade("ELECTRICIAN", "bolt", "catElectrician", "catElectricianBg"),
  trade("LOCKSMITH", "key", "catLocksmith", "catLocksmithBg"),
];
