// Tests never read the real env files: give src/config/env.ts a fixed API URL.
process.env.EXPO_PUBLIC_API_URL = "http://api.test";

// Secure storage is native-only: tests use an in-memory token store that starts empty.
jest.mock("@/auth/tokenStore", () => {
  let token: string | null = null;
  return {
    tokenStore: {
      get: jest.fn(async () => token),
      set: jest.fn(async (t: string) => {
        token = t;
      }),
      clear: jest.fn(async () => {
        token = null;
      }),
    },
  };
});

// The Work tab shows the handyman's standby setting: off with no districts, unless a test says otherwise.
jest.mock("@/api/preferences", () => ({
  preferencesApi: {
    get: jest.fn(() => Promise.resolve({ onStandby: false, districts: [], allDistricts: [], alertEmailMinutes: 15 })),
    save: jest.fn(),
  },
}));

// Home's bell asks for notifications on every signed-in render: none, unless a test says otherwise.
jest.mock("@/api/notifications", () => ({
  notificationsApi: {
    list: jest.fn(() => Promise.resolve({ unread: 0, items: [] })),
    markRead: jest.fn(() => Promise.resolve({ unread: 0 })),
  },
}));
