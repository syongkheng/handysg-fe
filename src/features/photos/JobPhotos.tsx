import { useEffect, useState } from "react";
import { ApiError } from "@/api/ApiError";
import { fileUrl } from "@/api/client";
import { jobsApi, type CustomerJob, type JobPhoto } from "@/api/jobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Card, Section } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { pickJobPhotos } from "@/features/handyman/licenceFile";
import { offersToReview } from "@/features/offers/offerText";
import { PHOTO_PRIVACY } from "./BookingPhotos";
import { PhotoTiles } from "./PhotoTiles";
import { PhotoViewer } from "./PhotoViewer";
import { UploadNotice } from "./UploadNotice";
import { photoErrorMessage, usePhotoUpload } from "./usePhotoUpload";

export const shownPhotos = (photos: readonly JobPhoto[]) => photos.map((p) => ({ id: p.id, url: fileUrl(p.url) }));

/**
 * The photos on the customer's job: see them any time, add or remove them while it's open. Nothing at
 * all when there are none and none can be added.
 */
export function JobPhotos({ job, onJob, refresh }: { job: CustomerJob; onJob: (job: CustomerJob) => void; refresh: () => void }) {
  const { getAccessToken } = useSessionActions();
  // Not while offers wait: the server refuses (409 job_has_offers) until they are all declined.
  const editable = job.status === "OPEN" && offersToReview(job) === 0;
  const [limits, setLimits] = useState<{ max: number; maxBytes: number }>();
  const [viewing, setViewing] = useState<number>();
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [problem, setProblem] = useState<{ title: string; message: string }>();
  const upload = usePhotoUpload(onJob);
  const photos = job.photos ?? [];

  useEffect(() => {
    if (!editable) return;
    let live = true;
    void (async () => {
      try {
        const o = await jobsApi.options(getAccessToken());
        if (live && o.maxPhotos) setLimits({ max: o.maxPhotos, maxBytes: o.photoMaxBytes });
      } catch {
        // Without the limits there's no Add tile; opening the page again asks again.
      }
    })();
    return () => {
      live = false;
    };
  }, [editable, getAccessToken]);

  const canAdd = editable && !!limits;
  if (photos.length === 0 && !canAdd) return null;
  const sending = upload.state.status === "sending";

  async function add() {
    if (!limits || picking || sending || removing) return;
    setPicking(true);
    const result = await pickJobPhotos(limits.max - photos.length, limits.maxBytes);
    setPicking(false);
    if (!result) return;
    upload.dismiss();
    setProblem(result.problem ? { title: "Some photos couldn’t be used", message: result.problem } : undefined);
    await upload.send(job.id, result.photos, job.photoCount);
  }

  async function remove(photoId: string) {
    setRemoving(true);
    setProblem(undefined);
    try {
      onJob(await jobsApi.removePhoto(job.id, photoId, getAccessToken()));
    } catch (e) {
      setProblem({ title: "Couldn’t remove the photo", message: photoErrorMessage(e) });
      if (e instanceof ApiError && (e.httpStatus === 409 || e.httpStatus === 404)) refresh();
    } finally {
      setRemoving(false);
    }
  }

  const shown = shownPhotos(photos);
  return (
    <Section title="Photos">
      <Card>
        <PhotoTiles photos={shown} max={limits?.max} onOpen={setViewing} onExpired={refresh} onAdd={canAdd ? () => void add() : undefined} adding={sending} />
        <AppText variant="xs" tone="textMuted">
          {editable ? PHOTO_PRIVACY : job.status === "DONE" || job.status === "COMPLETED" || job.status === "CANCELLED" ? "Handymen can’t see these photos now." : "The handyman who accepted can see these until the job is marked done."}
        </AppText>
      </Card>
      {removing ? <AppText tone="textMuted">Removing the photo…</AppText> : null}
      {problem ? <Notice title={problem.title}>{problem.message}</Notice> : null}
      {/* Once the job can't take photos there's nothing to try again. */}
      {editable || sending ? <UploadNotice state={upload.state} onRetry={() => void upload.retry()} onDismiss={upload.dismiss} /> : null}
      <PhotoViewer
        photos={shown}
        index={viewing}
        onIndex={setViewing}
        onClose={() => setViewing(undefined)}
        onExpired={refresh}
        onRemove={editable && !sending && !removing ? (p) => void remove(p.id) : undefined}
        confirmRemove
      />
    </Section>
  );
}
