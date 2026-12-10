import { auth } from "./auth";
import { common } from "./common";
import { nav } from "./nav";
import { settings } from "./settings";
import { trade } from "./trade";

/**
 * Every area's messages, in each language. To add an area: create `messages/<area>.ts` with
 * `defineMessages`, import it here and spread it into all four lines below.
 */
export const areas = { auth, common, nav, settings, trade } as const;

export const catalogs = {
  en: { ...auth.en, ...common.en, ...nav.en, ...settings.en, ...trade.en },
  zh: { ...auth.zh, ...common.zh, ...nav.zh, ...settings.zh, ...trade.zh },
  ms: { ...auth.ms, ...common.ms, ...nav.ms, ...settings.ms, ...trade.ms },
  ta: { ...auth.ta, ...common.ta, ...nav.ta, ...settings.ta, ...trade.ta },
} as const;

export type Messages = typeof catalogs.en;
export type MessageKey = keyof Messages;
