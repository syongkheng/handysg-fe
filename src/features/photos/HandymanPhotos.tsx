import { useState } from "react";
import type { HandymanJob } from "@/api/handymanJobs";
import { AppText } from "@/components";
import { shownPhotos } from "./JobPhotos";
import { PhotoTiles } from "./PhotoTiles";
import { PhotoViewer } from "./PhotoViewer";

/** The customer's photos on a job the handyman holds: shown until it's marked done, then said to be hidden. */
export function HandymanPhotos({ job, refresh }: { job: HandymanJob; refresh: () => void }) {
  const [viewing, setViewing] = useState<number>();
  const photos = shownPhotos(job.photos ?? []);
  if (photos.length === 0) {
    if (!job.photoCount) return null;
    return (
      <AppText variant="xs" tone="textMuted">
        {job.status === "DONE" ? "The photos are hidden now you’ve marked the job done." : "The photos are hidden now the job is finished."}
      </AppText>
    );
  }
  return (
    <>
      <AppText variant="xs" tone="textMuted">
        Photos from the customer
      </AppText>
      <PhotoTiles photos={photos} onOpen={setViewing} onExpired={refresh} />
      <PhotoViewer photos={photos} index={viewing} onIndex={setViewing} onClose={() => setViewing(undefined)} onExpired={refresh} />
    </>
  );
}
