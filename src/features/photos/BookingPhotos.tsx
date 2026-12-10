import { useState } from "react";
import { AppText, Card } from "@/components";
import type { PickedPhoto } from "@/features/handyman/licenceFile";
import { PhotoTiles } from "./PhotoTiles";
import { PhotoViewer } from "./PhotoViewer";
import { useAddPhotos, type AddResult } from "./useAddPhotos";

export const PHOTO_PRIVACY = "Only you and the handyman who accepts can see them, and the handyman only until the job is marked done. Location and other hidden data is removed; what’s in the picture stays.";

/** Optional photos chosen while booking. They're sent once the job is posted. */
export function BookingPhotos({ photos, onChange, max, maxBytes, disabled = false }: { photos: PickedPhoto[]; onChange: (photos: PickedPhoto[]) => void; max: number; maxBytes: number; disabled?: boolean }) {
  const [viewing, setViewing] = useState<number>();
  const [problem, setProblem] = useState<string>();
  // A local address names a picked photo well enough.
  const shown = photos.map((p) => ({ id: p.uri, url: p.uri }));

  function added(result: AddResult) {
    setProblem(result.problem);
    onChange([...photos, ...result.photos.filter((p) => !photos.some((had) => had.uri === p.uri))].slice(0, max));
  }
  const add = useAddPhotos({ room: max - photos.length, maxBytes, onResult: added, disabled });

  return (
    <Card>
      <AppText variant="md" weight={600} accessibilityRole="header">
        {`Photos (optional, up to ${max})`}
      </AppText>
      <PhotoTiles photos={shown} max={max} onOpen={setViewing} onAdd={add.start} adding={add.busy} />
      {add.sheet}
      {problem ? (
        <AppText variant="xs" tone="danger" accessibilityLiveRegion="polite">
          {problem}
        </AppText>
      ) : null}
      <AppText variant="xs" tone="textMuted">
        {PHOTO_PRIVACY}
      </AppText>
      <PhotoViewer photos={shown} index={viewing} onIndex={setViewing} onClose={() => setViewing(undefined)} onRemove={(p) => onChange(photos.filter((x) => x.uri !== p.id))} />
    </Card>
  );
}
