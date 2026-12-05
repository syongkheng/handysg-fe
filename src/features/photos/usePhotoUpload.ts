import { useRef, useState } from "react";
import { ApiError, CLIENT_ERROR } from "@/api/ApiError";
import { jobsApi, type CustomerJob } from "@/api/jobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { authErrorMessage } from "@/features/auth/authErrors";
import type { PickedPhoto } from "@/features/handyman/licenceFile";

export type UploadState =
  | { status: "idle" }
  | { status: "sending"; current: number; total: number }
  | { status: "done"; added: number }
  /** `left` are the ones not on the job. */
  | { status: "failed"; left: PickedPhoto[]; message: string; jobId: string; confirmed: number; total: number };

export function photoErrorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === "too_many_photos") return "This job already has as many photos as it can hold.";
    if (e.code === "job_state_changed") return "Photos can only be changed while the job is open.";
    if (e.code === "storage_unavailable") return "Photos can’t be saved right now. Please try again later.";
    if (e.code === "too_many_requests") return "That’s a lot of photos in a short time. Please try again later.";
    if (e.fieldName === "photo") return "HandySG couldn’t read that photo. Please choose another one.";
  }
  return authErrorMessage(e);
}

/** No answer, or not one that says what happened: the photo may or may not have arrived. */
const unsure = (e: unknown) => !(e instanceof ApiError) || e.httpStatus === 0 || e.httpStatus >= 500 || e.code === CLIENT_ERROR.badResponse;

/**
 * Adds photos to a job one by one. Sending a photo twice would add it twice, so after a lost reply (and
 * before trying again) the job is fetched to see how many it really has.
 */
export function usePhotoUpload(onJob: (job: CustomerJob) => void) {
  const { getAccessToken } = useSessionActions();
  const [state, setState] = useState<UploadState>({ status: "idle" });
  const busy = useRef(false);

  async function run(jobId: string, photos: PickedPhoto[], confirmed: number, retrying: boolean, total = photos.length) {
    if (busy.current || photos.length === 0) return;
    busy.current = true;
    let count = confirmed;
    let left = photos;
    const fetched = async () => {
      const job = await jobsApi.get(jobId, getAccessToken());
      onJob(job);
      return job.photoCount;
    };
    try {
      setState({ status: "sending", current: total - left.length + 1, total });
      if (retrying) {
        // Any that arrived after all aren't sent again.
        const now = await fetched();
        left = left.slice(Math.max(0, now - count));
        count = now;
      }
      while (left.length > 0) {
        setState({ status: "sending", current: total - left.length + 1, total });
        try {
          const job = await jobsApi.addPhoto(jobId, left[0].data, getAccessToken());
          onJob(job);
          count = job.photoCount;
        } catch (e) {
          if (!unsure(e)) throw e;
          const now = await fetched().catch(() => count);
          if (now <= count) throw e;
          count = now;
        }
        left = left.slice(1);
      }
      setState({ status: "done", added: total });
    } catch (e) {
      // The job moved on, or filled up: show it as it is now.
      if (e instanceof ApiError && e.httpStatus === 409) await fetched().catch(() => {});
      setState({ status: "failed", left, message: photoErrorMessage(e), jobId, confirmed: count, total });
    } finally {
      busy.current = false;
    }
  }

  return {
    state,
    send: (jobId: string, photos: PickedPhoto[], alreadyOnJob: number) => run(jobId, photos, alreadyOnJob, false),
    retry: () => (state.status === "failed" ? run(state.jobId, state.left, state.confirmed, true, state.total) : Promise.resolve()),
    dismiss: () => setState({ status: "idle" }),
  };
}
