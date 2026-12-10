import { useState, type ReactNode } from "react";
import { Linking, Platform } from "react-native";
import { cameraNotAskedYet, JOB_PHOTO_MESSAGES, pickJobPhotos, requestCameraAccess, type CameraAccess, type PhotoSource, type PickedPhoto } from "@/features/handyman/licenceFile";
import { PhotoSourceSheet } from "./PhotoSourceSheet";

export type AddResult = { photos: PickedPhoto[]; problem?: string };

/**
 * "Add photo": asks camera or library (on the web there is no camera, so it goes straight to the file
 * picker), asks for camera access only once "Take a photo" is chosen, then hands the result to `onResult`.
 * Render `sheet` once beside the button.
 */
export function useAddPhotos({ room, maxBytes, onResult, disabled = false }: { room: number; maxBytes: number; onResult: (result: AddResult) => void | Promise<void>; disabled?: boolean }): { start: () => void; busy: boolean; sheet: ReactNode } {
  const [open, setOpen] = useState(false);
  const [refused, setRefused] = useState<Exclude<CameraAccess, "granted">>();
  const [busy, setBusy] = useState(false);
  const [firstTime, setFirstTime] = useState(false);

  async function pick(source: PhotoSource) {
    setOpen(false);
    setRefused(undefined);
    setBusy(true);
    try {
      if (source === "camera") {
        let access: CameraAccess;
        try {
          access = await requestCameraAccess();
        } catch {
          await onResult({ photos: [], problem: JOB_PHOTO_MESSAGES.camera });
          return;
        }
        if (access !== "granted") {
          setRefused(access);
          setOpen(true);
          return;
        }
      }
      const result = await pickJobPhotos(room, maxBytes, source);
      if (result) await onResult(result);
    } finally {
      setBusy(false);
    }
  }

  function start() {
    if (busy || disabled || room < 1) return;
    if (Platform.OS === "web") void pick("library");
    else {
      setFirstTime(false);
      setOpen(true);
      void cameraNotAskedYet().then(setFirstTime);
    }
  }

  const close = () => {
    setOpen(false);
    setRefused(undefined);
  };
  const sheet = (
    <PhotoSourceSheet visible={open} refused={refused} firstTime={firstTime} onCamera={() => void pick("camera")} onLibrary={() => void pick("library")} onSettings={() => void Linking.openSettings().catch(() => {}).finally(close)} onCancel={close} />
  );
  return { start, busy, sheet };
}
