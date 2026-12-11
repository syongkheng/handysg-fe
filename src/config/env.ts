/**
 * The only file that reads process.env. Everything else imports `env` from here.
 *
 * Values come from .env.development (expo start) or .env.production (expo export / EAS),
 * which Expo loads and bakes into the bundle. Keys are listed in env.example.
 * Only EXPO_PUBLIC_* keys reach the app, and they are readable by anyone who has it: never put a secret here.
 *
 * Expo only inlines the literal form `process.env.EXPO_PUBLIC_X`, so each key is read by name below.
 */

export interface AppEnv {
  /** e.g. "http://localhost:3000" or "https://api.handysg.sg". No trailing slash. */
  apiUrl: string;
  isDev: boolean;
  /**
   * Raster tile URL template for the live map, e.g. "https://tile.openstreetmap.org/{z}/{x}/{y}.png".
   * Empty when not set in a release build: the map is then left out and the card says so in words.
   */
  mapTileUrl: string;
  /** Public contact details for the Help page: each is set only when its key is filled in and valid. */
  support: SupportEnv;
  /** Public Google OAuth client IDs for "Continue with Google". Each is set only when its key is filled in. */
  social: SocialEnv;
}

export interface SocialEnv {
  /** Web OAuth client ID ("<id>.apps.googleusercontent.com"): used by the web button and as the server client ID on Android and iOS. */
  googleWebClientId?: string;
  /** iOS OAuth client ID. The config plugin (plugins/withSocialSignIn.js) reads the same key at build time. */
  googleIosClientId?: string;
}

export interface SupportEnv {
  email?: string;
  /** As typed, e.g. "+65 6123 4567". */
  phone?: string;
  /** Digits only, with the country code, e.g. "6561234567". */
  whatsapp?: string;
  /** e.g. "Mon to Fri, 9am to 6pm". */
  hours?: string;
}

interface RawEnv {
  EXPO_PUBLIC_API_URL?: string;
  EXPO_PUBLIC_MAP_TILE_URL?: string;
  EXPO_PUBLIC_SUPPORT_EMAIL?: string;
  EXPO_PUBLIC_SUPPORT_PHONE?: string;
  EXPO_PUBLIC_SUPPORT_WHATSAPP?: string;
  EXPO_PUBLIC_SUPPORT_HOURS?: string;
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?: string;
  EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?: string;
}

const GOOGLE_CLIENT_ID = /^[A-Za-z0-9._-]+\.apps\.googleusercontent\.com$/;
/** A client ID that doesn't look right is left out (the button then stays hidden) rather than failing the app. */
function parseSocial(raw: RawEnv): SocialEnv {
  const web = raw.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  const ios = raw.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  return {
    googleWebClientId: web && GOOGLE_CLIENT_ID.test(web) ? web : undefined,
    googleIosClientId: ios && GOOGLE_CLIENT_ID.test(ios) ? ios : undefined,
  };
}

/** Contact details are optional and shown to everyone, so a value that doesn't look right is left out rather than failing the app. */
function parseSupport(raw: RawEnv): SupportEnv {
  const email = raw.EXPO_PUBLIC_SUPPORT_EMAIL?.trim();
  const phone = raw.EXPO_PUBLIC_SUPPORT_PHONE?.trim();
  const whatsapp = raw.EXPO_PUBLIC_SUPPORT_WHATSAPP?.replace(/\D/g, "");
  const hours = raw.EXPO_PUBLIC_SUPPORT_HOURS?.trim();
  return {
    email: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined,
    phone: phone && /^\+?[\d\s()-]{6,}$/.test(phone) ? phone : undefined,
    whatsapp: whatsapp && whatsapp.length >= 8 ? whatsapp : undefined,
    hours: hours || undefined,
  };
}

/** OpenStreetMap's public tile server: fine for development only (its usage policy forbids heavy production use). */
export const DEV_MAP_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export function parseEnv(raw: RawEnv, isDev: boolean): AppEnv {
  const value = raw.EXPO_PUBLIC_API_URL?.trim();
  if (!value) {
    throw new Error(
      "EXPO_PUBLIC_API_URL is not set. Add it to .env.development (see env.example), then restart `npm start`.",
    );
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`EXPO_PUBLIC_API_URL must be a full URL like http://localhost:3000 (got something else).`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("EXPO_PUBLIC_API_URL must start with http:// or https://.");
  }
  // Release builds talk to the real API, which is HTTPS only.
  if (!isDev && url.protocol !== "https:") {
    throw new Error("EXPO_PUBLIC_API_URL must use https:// in production builds.");
  }

  const tiles = raw.EXPO_PUBLIC_MAP_TILE_URL?.trim() ?? "";
  if (tiles) {
    let tileUrl: URL;
    try {
      tileUrl = new URL(tiles.replace(/\{[xyz]\}/g, "0"));
    } catch {
      throw new Error("EXPO_PUBLIC_MAP_TILE_URL must be a full https:// URL with {z}, {x} and {y} in it.");
    }
    if (tileUrl.protocol !== "https:" || !["{z}", "{x}", "{y}"].every((part) => tiles.includes(part))) {
      throw new Error("EXPO_PUBLIC_MAP_TILE_URL must be a full https:// URL with {z}, {x} and {y} in it.");
    }
  }

  return { apiUrl: value.replace(/\/+$/, ""), isDev, mapTileUrl: tiles || (isDev ? DEV_MAP_TILE_URL : ""), support: parseSupport(raw), social: parseSocial(raw) };
}

export const env: AppEnv = parseEnv(
  {
    EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
    EXPO_PUBLIC_MAP_TILE_URL: process.env.EXPO_PUBLIC_MAP_TILE_URL,
    EXPO_PUBLIC_SUPPORT_EMAIL: process.env.EXPO_PUBLIC_SUPPORT_EMAIL,
    EXPO_PUBLIC_SUPPORT_PHONE: process.env.EXPO_PUBLIC_SUPPORT_PHONE,
    EXPO_PUBLIC_SUPPORT_WHATSAPP: process.env.EXPO_PUBLIC_SUPPORT_WHATSAPP,
    EXPO_PUBLIC_SUPPORT_HOURS: process.env.EXPO_PUBLIC_SUPPORT_HOURS,
    EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  },
  __DEV__,
);
