import { common } from "./common";

/**
 * Every area's messages, in each language. To add an area: create `messages/<area>.ts` with
 * `defineMessages`, import it here and spread it into all four lines below.
 */
export const areas = { common } as const;

export const catalogs = {
  en: { ...common.en },
  zh: { ...common.zh },
  ms: { ...common.ms },
  ta: { ...common.ta },
} as const;

export type Messages = typeof catalogs.en;
export type MessageKey = keyof Messages;
