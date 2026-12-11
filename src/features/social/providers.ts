import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { socialApi, type Providers, type SocialProvider } from "@/api/social";
import { nativeAppleSupported } from "./nativeApple";
import { nativeGoogleSupported } from "./nativeGoogle";
import { webGoogleSupported } from "./webGoogle";

const NONE: Providers = { google: false, apple: false };
/** What the API says is on (`server`) and what this device can also run (`usable`). */
export interface ProviderState {
  server: Providers;
  usable: Providers;
}
const NOTHING: ProviderState = { server: NONE, usable: NONE };
let cached: ProviderState | null = null;
let inFlight: Promise<ProviderState> | null = null;

/** For tests: forget what the API said. */
export function resetProviders(): void {
  cached = null;
  inFlight = null;
}

/** Can this device run the provider's own sign-in? Google: native module or web script plus a client ID. Apple: iOS only. */
async function deviceCan(): Promise<Providers> {
  return {
    google: Platform.OS === "web" ? webGoogleSupported() : nativeGoogleSupported(),
    apple: await nativeAppleSupported(),
  };
}

/**
 * Which buttons to show: what the API says is on AND what this device can do. Any failure (offline, an
 * older API, a missing module) means none, and nothing else in the app changes. A failure isn't
 * remembered, so the next screen asks again.
 */
async function load(): Promise<ProviderState> {
  try {
    const [server, device] = await Promise.all([socialApi.providers(), deviceCan()]);
    const on = { google: server.google === true, apple: server.apple === true };
    const result = { server: on, usable: { google: on.google && device.google, apple: on.apple && device.apple } };
    cached = result;
    return result;
  } catch {
    return NOTHING;
  } finally {
    inFlight = null;
  }
}

export function useProviderState(): ProviderState {
  const [providers, setProviders] = useState<ProviderState>(cached ?? NOTHING);
  useEffect(() => {
    if (cached) return;
    let live = true;
    inFlight ??= load();
    void inFlight.then((p) => live && setProviders(p));
    return () => {
      live = false;
    };
  }, []);
  return providers;
}

/** The buttons to show: on in the API and runnable here. */
export function useProviders(): Providers {
  return useProviderState().usable;
}

export const anyProvider = (p: Providers): boolean => p.google || p.apple;
export const PROVIDERS: readonly SocialProvider[] = ["google", "apple"];
