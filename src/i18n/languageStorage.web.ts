const KEY = "handysg.language";

/** Web: localStorage (a language name is not personal data). Blocked or unavailable storage is ignored: the choice just won't survive a reload. */
export const languageStorage = {
  get: async (): Promise<string | null> => {
    try {
      return globalThis.localStorage?.getItem(KEY) ?? null;
    } catch {
      return null;
    }
  },
  set: async (value: string): Promise<void> => {
    try {
      globalThis.localStorage?.setItem(KEY, value);
    } catch {
      /* storage blocked */
    }
  },
};
