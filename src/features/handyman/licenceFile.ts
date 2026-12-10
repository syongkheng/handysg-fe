import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";

/** The backend's LICENCE_FILE_MAX_BYTES. */
export const LICENCE_FILE_MAX_BYTES = 10 * 1024 * 1024;

const PHOTO_TYPES = ["image/jpeg", "image/png"];
const FILE_TYPES = [...PHOTO_TYPES, "application/pdf"];
const TYPE_BY_EXTENSION: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", pdf: "application/pdf" };

export const FILE_MESSAGES = {
  missing: "Add a photo or file of your licence.",
  type: "Choose a JPG, PNG or PDF file.",
  photoType: "That photo couldn’t be turned into a JPG or PNG. Choose another photo, or a file.",
  tooBig: "Choose a file of 10 MB or smaller.",
  empty: "That file is empty. Choose another one.",
  unreadable: "Couldn’t open that. Try again, or choose another one.",
} as const;

/** A licence file that has been picked and is ready to send. */
export interface LicenceFile {
  name: string;
  /** Bytes. */
  size: number;
  /** What goes into the upload: an expo-file-system File on iOS and Android, the picker's File on web. */
  data: Blob;
}

/** A usable file, why the picked one can't be used, or null if the user backed out. */
export type PickResult = { file: LicenceFile } | { error: string } | null;

interface Picked {
  uri: string;
  name: string;
  mimeType?: string | null;
  size?: number | null;
  /** Web only. */
  webFile?: Blob;
}

/** The type the picker reports, or failing that the one the file's extension says. */
function typeOf({ mimeType, uri, name }: Picked): string | undefined {
  if (mimeType && mimeType !== "application/octet-stream") return mimeType.toLowerCase();
  const extension = /\.([a-z0-9]+)$/i.exec(Platform.OS === "web" ? name : uri)?.[1];
  return extension ? TYPE_BY_EXTENSION[extension.toLowerCase()] : undefined;
}

/** Checks type and size before anything is sent. The server checks the content again. */
function check(picked: Picked, allowed: string[], wrongType: string, maxBytes = LICENCE_FILE_MAX_BYTES, tooBig: string = FILE_MESSAGES.tooBig): PickResult {
  const type = typeOf(picked);
  if (!type || !allowed.includes(type)) return { error: wrongType };
  // The global fetch (expo/fetch) needs a real file object: it rejects React Native's { uri, name, type }.
  const data: Blob | undefined = Platform.OS === "web" ? picked.webFile : new File(picked.uri);
  if (!data) return { error: FILE_MESSAGES.unreadable };
  const size = picked.size ?? data.size;
  if (!size) return { error: FILE_MESSAGES.empty };
  if (size > maxBytes) return { error: tooBig };
  return { file: { name: picked.name, size, data } };
}

/**
 * The system photo library: no permission prompt, the picker hands over only what's picked. (The camera is `pickJobPhotos(…, "camera")`.)
 * iPhones store photos as HEIC, which the API refuses: "Compatible" plus a quality below 1 asks for a
 * re-encoded JPEG, and the type check still catches anything that comes through as something else.
 */
function openLibrary(options: Pick<ImagePicker.ImagePickerOptions, "allowsMultipleSelection" | "selectionLimit"> = {}) {
  return ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    quality: 0.9,
    ...options,
  });
}

const asPicked = (a: ImagePicker.ImagePickerAsset): Picked => ({ uri: a.uri, name: a.fileName || "Photo", mimeType: a.mimeType, size: a.fileSize, webFile: a.file });

export const JOB_PHOTO_MESSAGES = {
  camera: "Couldn’t open the camera. Please try again, or choose a photo from your library.",
  type: "That photo couldn’t be turned into a JPG or PNG. Please choose another one.",
  tooBig: "That photo is too large. Please choose one of 10 MB or smaller.",
  tooMany: (room: number) => `Only ${room} more ${room === 1 ? "photo fits" : "photos fit"}, so the rest were left out.`,
} as const;

/** A job photo picked from the library: `uri` shows it, `data` is what's uploaded. */
export interface PickedPhoto extends LicenceFile {
  uri: string;
}

export type PhotoSource = "library" | "camera";

/** Camera access for taking a job photo: asked only when the person chooses to take one. */
export type CameraAccess = "granted" | "denied" | "blocked";

/** True only while the phone has never been asked, so the sheet can say it is about to ask. Any doubt: false. */
export async function cameraNotAskedYet(): Promise<boolean> {
  try {
    return (await ImagePicker.getCameraPermissionsAsync()).status === ImagePicker.PermissionStatus.UNDETERMINED;
  } catch {
    return false;
  }
}

/** `blocked`: the phone won't ask again, so only Settings can allow it. */
export async function requestCameraAccess(): Promise<CameraAccess> {
  const answer = await ImagePicker.requestCameraPermissionsAsync();
  if (answer.granted) return "granted";
  return answer.canAskAgain ? "denied" : "blocked";
}

/**
 * Up to `room` photos for a job, from the library or (one photo) the camera: those that can be sent, and why
 * any were left out. Null if the user backed out. The camera's permission is checked before this is called.
 */
export async function pickJobPhotos(room: number, maxBytes: number, source: PhotoSource = "library"): Promise<{ photos: PickedPhoto[]; problem?: string } | null> {
  try {
    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.9 })
        : await openLibrary(room > 1 ? { allowsMultipleSelection: true, selectionLimit: room } : {});
    if (result.canceled) return null;
    const photos: PickedPhoto[] = [];
    // Not every platform holds the picker to the limit.
    let problem: string | undefined = result.assets.length > room ? JOB_PHOTO_MESSAGES.tooMany(room) : undefined;
    for (const asset of result.assets.slice(0, room)) {
      const checked = check(asPicked(asset), PHOTO_TYPES, JOB_PHOTO_MESSAGES.type, maxBytes, JOB_PHOTO_MESSAGES.tooBig);
      if (!checked) continue;
      if ("error" in checked) problem = checked.error;
      else photos.push({ ...checked.file, uri: asset.uri });
    }
    return { photos, problem };
  } catch {
    return { photos: [], problem: source === "camera" ? JOB_PHOTO_MESSAGES.camera : FILE_MESSAGES.unreadable };
  }
}

/** One photo of a licence. */
export async function pickLicencePhoto(): Promise<PickResult> {
  try {
    const result = await openLibrary();
    if (result.canceled) return null;
    return check(asPicked(result.assets[0]), PHOTO_TYPES, FILE_MESSAGES.photoType);
  } catch {
    return { error: FILE_MESSAGES.unreadable };
  }
}

/** One JPG, PNG or PDF from Files (or the browser's file dialog). */
export async function pickLicenceDocument(): Promise<PickResult> {
  try {
    // Copied to the cache so it can be read for the upload; no base64 copy on web.
    const result = await DocumentPicker.getDocumentAsync({ type: FILE_TYPES, copyToCacheDirectory: true, base64: false });
    if (result.canceled) return null;
    const a = result.assets[0];
    return check({ uri: a.uri, name: a.name, mimeType: a.mimeType, size: a.size, webFile: a.file }, FILE_TYPES, FILE_MESSAGES.type);
  } catch {
    return { error: FILE_MESSAGES.unreadable };
  }
}

/** 340000 → "332 KB", 2500000 → "2.4 MB". */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
