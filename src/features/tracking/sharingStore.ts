import * as SecureStore from "expo-secure-store";

/**
 * The one thing kept to resume sharing after the app was closed and the system started it again for a
 * location update: which job is being travelled. Never a position. Native only (sharingStore.web.ts is a no-op).
 */
const KEY = "handysg.sharingJob";

export const sharingStore = {
  get: () => SecureStore.getItemAsync(KEY),
  set: (jobId: string) => SecureStore.setItemAsync(KEY, jobId),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
