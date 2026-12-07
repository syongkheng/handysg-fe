import * as TaskManager from "expo-task-manager";
import type * as Location from "expo-location";
import { TRAVEL_TASK, toFix } from "./nativeLocation";
import { handleFixes, stopSharing } from "./sharing";

/**
 * The background task that receives positions while the handyman is on the way. It must be defined
 * at the top level of the bundle (imported by src/app/_layout.tsx), because the system may start the
 * app just to run it. Does nothing unless a job is being travelled (see sharing.ts).
 */
TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TRAVEL_TASK, async ({ data, error }) => {
  if (error) {
    // Never the position: only that the phone reported a problem.
    await stopSharing("task_error");
    return;
  }
  await handleFixes((data?.locations ?? []).map(toFix));
});
