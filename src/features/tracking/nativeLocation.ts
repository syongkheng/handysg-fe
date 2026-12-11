import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Location from "expo-location";
import { t } from "@/i18n";
import type { Fix, PermissionOutcome, SharingMode } from "./types";

/** The background task's name. Defined in travelTask.ts, at the top level of the app. */
export const TRAVEL_TASK = "handysg-travel-location";

/** About every 3 seconds is the aim; the phone may be slower (iOS ignores the time and goes by distance). */
export const PING_INTERVAL_MS = 3000;

/** Expo Go has no background location (and no MapLibre): it shares only while HandySG is open. */
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

const UPDATE_OPTIONS = {
  accuracy: Location.Accuracy.Balanced,
  timeInterval: PING_INTERVAL_MS,
  distanceInterval: 1,
} as const;

export const NOTIFICATION = {
  get notificationTitle() {
    return t("tracking.notifTitle");
  },
  get notificationBody() {
    return t("tracking.notifBody");
  },
};

export const isSharingSupported = true;

type Reading = Pick<Location.LocationObject, "coords" | "timestamp">;

/** The position and its accuracy, in the shape that is sent. Never logged. */
export function toFix(reading: Reading): Fix {
  const { latitude, longitude, accuracy } = reading.coords;
  return { lat: latitude, lng: longitude, accuracyM: accuracy && accuracy > 0 ? Math.min(accuracy, 10_000) : 100, timestamp: reading.timestamp };
}

/** Asks for foreground, then (if that was given) "always" location. Say why before calling this. */
export async function requestPermission(): Promise<PermissionOutcome> {
  try {
    if (!(await Location.hasServicesEnabledAsync())) return { kind: "services_off" };
    const foreground = await Location.requestForegroundPermissionsAsync();
    if (!foreground.granted) return { kind: "denied", canAskAgain: foreground.canAskAgain };
    if (inExpoGo) return { kind: "granted", mode: "foreground" };
    const background = await Location.requestBackgroundPermissionsAsync();
    return { kind: "granted", mode: background.granted ? "background" : "foreground" };
  } catch {
    return { kind: "unavailable" };
  }
}

/** What is already allowed, without asking. */
export async function checkPermission(): Promise<PermissionOutcome> {
  try {
    if (!(await Location.hasServicesEnabledAsync())) return { kind: "services_off" };
    const foreground = await Location.getForegroundPermissionsAsync();
    if (!foreground.granted) return { kind: "denied", canAskAgain: foreground.canAskAgain };
    if (inExpoGo) return { kind: "granted", mode: "foreground" };
    const background = await Location.getBackgroundPermissionsAsync();
    return { kind: "granted", mode: background.granted ? "background" : "foreground" };
  } catch {
    return { kind: "unavailable" };
  }
}

let watching: Location.LocationSubscription | null = null;

/**
 * Starts position updates. "background": the system keeps delivering them to the task in travelTask.ts
 * (Android shows a notification while it runs). "foreground": only while the app is open, delivered here.
 */
export async function startUpdates(mode: SharingMode, onFixes: (fixes: Fix[]) => void): Promise<void> {
  await stopUpdates();
  if (mode === "background") {
    await Location.startLocationUpdatesAsync(TRAVEL_TASK, {
      ...UPDATE_OPTIONS,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      activityType: Location.ActivityType.AutomotiveNavigation,
      foregroundService: { ...NOTIFICATION, killServiceOnDestroy: false },
    });
  } else {
    watching = await Location.watchPositionAsync(UPDATE_OPTIONS, (reading) => onFixes([toFix(reading)]));
  }
}

export async function stopUpdates(): Promise<void> {
  watching?.remove();
  watching = null;
  if (await Location.hasStartedLocationUpdatesAsync(TRAVEL_TASK)) await Location.stopLocationUpdatesAsync(TRAVEL_TASK);
}
