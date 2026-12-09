import * as SecureStore from "expo-secure-store";

/**
 * Where an unfinished booking is kept on iOS and Android: the Keychain / Keystore via expo-secure-store,
 * the same store as the sign-in token. Web uses draftStorage.web.ts (memory only).
 */
export const draftStorage = {
  get: (key: string) => SecureStore.getItemAsync(key),
  set: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(key),
};
