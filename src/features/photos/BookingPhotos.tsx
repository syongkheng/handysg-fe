import { useState } from "react";
import { AppText, Card } from "@/components";
import { pickJobPhotos, type PickedPhoto } from "@/features/handyman/licenceFile";
import { PhotoTiles } from "./PhotoTiles";
import { PhotoViewer } from "./PhotoViewer";

export const PHOTO_PRIVACY = "Only you and the handyman who accepts can see them, and the handyman only until the job is marked done. Location and other hidden data is removed; what’s in the picture stays.";

/** Optional photos chosen while booking. They're sent once the job is posted. */
export function BookingPhotos({ photos, onChange, max, maxBytes, disabled = false }: { photos: PickedPhoto[]; onChange: (photos: PickedPhoto[]) => void; max: number; maxBytes: number; disabled?: boolean }) {
  const [viewing, setViewing] = useState<number>();
  const [picking, setPicking] = useState(false);
  const [problem, setProblem] = useState<string>();
  // A local address names a picked photo well enough.
  const shown = photos.map((p) => ({ id: p.uri, url: p.uri }));

  async function add() {
    if (picking || disabled) return;
    setPicking(true);
    const result = await pickJobPhotos(max - photos.length, maxBytes);
    setPicking(false);
    if (!result) return;
    setProblem(result.problem);
    onChange([...photos, ...result.photos.filter((p) => !photos.some((had) => had.uri === p.uri))].slice(0, max));
  }

  return (
    <Card>
      <AppText variant="md" weight={600} accessibilityRole="header">
        {`Photos (optional, up to ${max})`}
      </AppText>
      <PhotoTiles photos={shown} max={max} onOpen={setViewing} onAdd={() => void add()} />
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
