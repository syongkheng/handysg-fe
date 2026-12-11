import { useEffect, useState } from "react";
import { ApiError } from "@/api/ApiError";
import { fileUrl } from "@/api/client";
import { jobsApi, type CustomerJob, type JobPhoto } from "@/api/jobs";
import { useT } from "@/i18n";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Card, Section } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { offersToReview } from "@/features/offers/offerText";
import { PhotoTiles } from "./PhotoTiles";
import { PhotoViewer } from "./PhotoViewer";
import { UploadNotice } from "./UploadNotice";
import { useAddPhotos, type AddResult } from "./useAddPhotos";
import { photoErrorMessage, usePhotoUpload } from "./usePhotoUpload";

export const shownPhotos = (photos: readonly JobPhoto[]) => photos.map((p) => ({ id: p.id, url: fileUrl(p.url) }));

/**
 * The photos on the customer's job: see them any time, add or remove them while it's open. Nothing at
 * all when there are none and none can be added.
 */
export function JobPhotos({ job, onJob, refresh }: { job: CustomerJob; onJob: (job: CustomerJob) => void; refresh: () => void }) {
  const { getAccessToken } = useSessionActions();
  const { t } = useT();
  // Not while offers wait: the server refuses (409 job_has_offers) until they are all declined.
  const editable = job.status === "OPEN" && offersToReview(job) === 0;
  const [limits, setLimits] = useState<{ max: number; maxBytes: number }>();
  const [viewing, setViewing] = useState<number>();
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
  const sending = upload.state.status === "sending";

  async function added(result: AddResult) {
    upload.dismiss();
    setProblem(result.problem ? { title: t("photos.someCouldnt"), message: result.problem } : undefined);
    await upload.send(job.id, result.photos, job.photoCount);
  }
  const add = useAddPhotos({ room: (limits?.max ?? 0) - photos.length, maxBytes: limits?.maxBytes ?? 0, onResult: added, disabled: !limits || sending || removing });
  if (photos.length === 0 && !canAdd) return null;

  async function remove(photoId: string) {
    setRemoving(true);
    setProblem(undefined);
    try {
      onJob(await jobsApi.removePhoto(job.id, photoId, getAccessToken()));
    } catch (e) {
      setProblem({ title: t("photos.cantRemove"), message: photoErrorMessage(e) });
      if (e instanceof ApiError && (e.httpStatus === 409 || e.httpStatus === 404)) refresh();
    } finally {
      setRemoving(false);
    }
  }

  const shown = shownPhotos(photos);
  return (
    <Section title={t("photos.title")}>
      <Card>
        <PhotoTiles photos={shown} max={limits?.max} onOpen={setViewing} onExpired={refresh} onAdd={canAdd ? add.start : undefined} adding={sending || add.busy} />
        {add.sheet}
        <AppText variant="xs" tone="textMuted">
          {editable ? t("photos.privacy") : job.status === "DONE" || job.status === "COMPLETED" || job.status === "CANCELLED" ? t("photos.cantSeeNow") : t("photos.acceptedCanSee")}
        </AppText>
      </Card>
      {removing ? <AppText tone="textMuted">{t("photos.removing")}</AppText> : null}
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
