/** Web: kept in memory only, never in localStorage (see tokenStore.web.ts). A reload starts a fresh booking. */
const saved = new Map<string, string>();

export const draftStorage = {
  get: async (key: string): Promise<string | null> => saved.get(key) ?? null,
  set: async (key: string, value: string) => {
    saved.set(key, value);
  },
  remove: async (key: string) => {
    saved.delete(key);
  },
};
