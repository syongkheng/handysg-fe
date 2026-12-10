import * as SecureStore from "expo-secure-store";

const KEY = "handysg.language";

/**
 * Where the language choice is kept on iOS and Android: expo-secure-store, the same on-device store as the
 * sign-in token and booking draft (the app has no other key-value storage, and adding one is not worth it
 * for a single word). Web uses languageStorage.web.ts. Holds only "system", "en", "zh", "ms" or "ta".
 */
export const languageStorage = {
  get: () => SecureStore.getItemAsync(KEY),
  set: (value: string) => SecureStore.setItemAsync(KEY, value),
};
