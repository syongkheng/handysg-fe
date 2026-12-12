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

// The language choice is kept in memory here, and the phone speaks English, unless a test says otherwise.
jest.mock("@/i18n/languageStorage", () => {
  let saved: string | null = null;
  return {
    languageStorage: {
      get: jest.fn(async () => saved),
      set: jest.fn(async (v: string) => {
        saved = v;
      }),
    },
  };
});
jest.mock("expo-localization", () => ({
  getLocales: jest.fn(() => [{ languageCode: "en", languageTag: "en-SG", languageScriptCode: null }]),
}));

// The Work tab shows the handyman's standby setting: off with no districts, unless a test says otherwise.
jest.mock("@/api/preferences", () => ({
  preferencesApi: {
    get: jest.fn(() => Promise.resolve({ onStandby: false, districts: [], allDistricts: [], alertEmailMinutes: 15 })),
    save: jest.fn(),
  },
}));

// Favourites are off (404) unless a test says otherwise: no Favourites row, and no favourites call reaches the network.
jest.mock("@/api/favourites", () => ({
  favouritesApi: { list: jest.fn(() => Promise.resolve(null)), save: jest.fn(), remove: jest.fn() },
}));

// Job statements are off (404) unless a test says otherwise: no Statements row or link, and no statements call reaches the network.
jest.mock("@/api/statements", () => ({
  ...jest.requireActual("@/api/statements"),
  statementsApi: { list: jest.fn(() => Promise.resolve(null)), get: jest.fn(), put: jest.fn() },
}));

// Contact support is off (404) unless a test says otherwise: no Support row or link, and no support call reaches the network.
jest.mock("@/api/support", () => ({
  ...jest.requireActual("@/api/support"),
  supportApi: { options: jest.fn(() => Promise.resolve(null)), list: jest.fn(), get: jest.fn(), create: jest.fn(), send: jest.fn(), close: jest.fn(), notices: jest.fn(() => Promise.resolve({ unread: 0, items: [] })), markRead: jest.fn(() => Promise.resolve({ unread: 0 })) },
}));

// Membership is off (404) unless a test says otherwise: no Membership card, and no membership call reaches the network.
jest.mock("@/api/membership", () => ({
  ...jest.requireActual("@/api/membership"),
  membershipApi: { get: jest.fn(() => Promise.resolve(null)), notices: jest.fn(() => Promise.resolve(null)), recap: jest.fn(() => Promise.resolve(null)), markRead: jest.fn(() => Promise.resolve({ unread: 0 })) },
}));

// Home's bell asks for notifications on every signed-in render: none, unless a test says otherwise.
jest.mock("@/api/notifications", () => ({
  notificationsApi: {
    list: jest.fn(() => Promise.resolve({ unread: 0, items: [] })),
    markRead: jest.fn(() => Promise.resolve({ unread: 0 })),
  },
}));

// The live stream (Server-Sent Events): never opened for real. A test that wants one takes the handlers
// from the mock's calls (see src/test/routes/liveSignals.test.tsx); by default it just stays quietly open.
jest.mock("@/features/events/eventStream", () => ({
  ...jest.requireActual("@/features/events/eventStream"),
  runEventStream: jest.fn((_token: string, signal: AbortSignal) => new Promise<void>((_resolve, reject) => signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError"))))),
}));

// Native location and its background task: a phone with everything allowed, doing nothing, unless a test says otherwise.
jest.mock("expo-location", () => ({
  Accuracy: { Lowest: 1, Low: 2, Balanced: 3, High: 4, Highest: 5, BestForNavigation: 6 },
  ActivityType: { Other: 1, AutomotiveNavigation: 2, Fitness: 3, OtherNavigation: 4, Airborne: 5 },
  hasServicesEnabledAsync: jest.fn(() => Promise.resolve(true)),
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
  requestBackgroundPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
  getForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
  getBackgroundPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
  startLocationUpdatesAsync: jest.fn(() => Promise.resolve()),
  stopLocationUpdatesAsync: jest.fn(() => Promise.resolve()),
  hasStartedLocationUpdatesAsync: jest.fn(() => Promise.resolve(false)),
  watchPositionAsync: jest.fn(() => Promise.resolve({ remove: jest.fn() })),
}));
jest.mock("expo-task-manager", () => ({ defineTask: jest.fn() }));

// What is saved to resume sharing (a job id only): in memory.
jest.mock("@/features/tracking/sharingStore", () => {
  let saved: string | null = null;
  return {
    sharingStore: {
      get: jest.fn(async () => saved),
      set: jest.fn(async (id: string) => {
        saved = id;
      }),
      clear: jest.fn(async () => {
        saved = null;
      }),
    },
  };
});

// The map is native code (MapLibre): tests see a stand-in that shows what it was given.
jest.mock("@/features/tracking/LiveMap", () => {
  const { View } = jest.requireActual("react-native");
  const { createElement } = jest.requireActual("react");
  return {
    LiveMap: (props: { lat: number; lng: number; accuracyM?: number; stale: boolean }) =>
      createElement(View, { testID: "live-map", accessibilityLabel: JSON.stringify(props) }),
  };
});

// Nobody is sharing a location, and nothing is sent, unless a test says otherwise.
jest.mock("@/api/location", () => ({
  jobLocationApi: { get: jest.fn(() => Promise.resolve({ state: "NONE" })) },
  handymanLocationApi: { send: jest.fn(() => Promise.resolve({ accepted: true })) },
}));

// An unfinished booking is kept in memory here, and starts empty in every test file.
jest.mock("@/features/booking/draftStorage", () => {
  const saved = new Map<string, string>();
  return {
    /** For a test that needs a clean start. */
    resetDraftStorage: () => saved.clear(),
    draftStorage: {
      get: jest.fn(async (k: string) => saved.get(k) ?? null),
      set: jest.fn(async (k: string, v: string) => {
        saved.set(k, v);
      }),
      remove: jest.fn(async (k: string) => {
        saved.delete(k);
      }),
    },
  };
});

// Sign in with Google or Apple is off (the API says neither is on) unless a test says otherwise: no buttons,
// and nothing reaches the network. The native modules are not loaded at all in tests (they are mocked per test).
jest.mock("@/api/social", () => ({
  socialApi: {
    providers: jest.fn(() => Promise.resolve({ google: false, apple: false })),
    nonce: jest.fn(),
    login: jest.fn(),
    register: jest.fn(),
    linkStart: jest.fn(),
    linkConfirm: jest.fn(),
    identities: jest.fn(() => Promise.resolve({ identities: [] })),
    link: jest.fn(),
    unlink: jest.fn(),
    proofCode: jest.fn(),
    setPassword: jest.fn(),
    startDeletionSocial: jest.fn(),
  },
}));
jest.mock("@/features/social/nativeGoogle", () => ({ nativeGoogleSupported: jest.fn(() => false), nativeGoogleToken: jest.fn() }));
jest.mock("@/features/social/nativeApple", () => ({ appleModule: jest.fn(() => null), nativeAppleSupported: jest.fn(() => Promise.resolve(false)), nativeAppleToken: jest.fn() }));
