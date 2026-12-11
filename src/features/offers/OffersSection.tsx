import { useCallback, useState } from "react";
import { View } from "react-native";
import type { CustomerJob } from "@/api/jobs";
import { offersApi, type CustomerOffer } from "@/api/offers";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Section } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { Notice } from "@/features/auth/Notice";
import { authErrorMessage } from "@/features/auth/authErrors";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { StaleNote } from "@/features/jobs/StaleNote";
import { JOB_POLL_MS, useLiveData } from "@/features/jobs/useLiveData";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { OfferCard } from "./OfferCard";
import { chooseMessage, declineMessage, offerErrorMessage } from "./offerText";

/**
 * The offers on an open job, one card each, with Message, Choose and Decline. Shown only while the
 * job is OPEN and the server sends `offerCount`. Choosing hands the job back (now accepted) to the
 * page; every 409 reloads the list and says in plain words that nothing was chosen. The live signal
 * for the job refreshes it.
 */
export function OffersSection({
  job,
  onChosen,
  onChanged,
}: {
  job: Pick<CustomerJob, "id" | "trade">;
  /** The job after choosing (accepted, quoted or confirmed). */
  onChosen: (job: CustomerJob) => void;
  /** An offer was declined, or something changed: the page asks again. */
  onChanged: () => void;
}) {
  const { getAccessToken } = useSessionActions();
  const { t } = useT();
  const open = useOpenOnce();
  const { state, refresh, apply } = useLiveData(
    useCallback((signal: AbortSignal) => offersApi.list(job.id, getAccessToken(), signal), [job.id, getAccessToken]),
    () => JOB_POLL_MS,
    { signals: job.id },
  );
  const [choosing, setChoosing] = useState<CustomerOffer>();
  const [declining, setDeclining] = useState<CustomerOffer>();
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();

  async function choose(offer: CustomerOffer) {
    setChoosing(undefined);
    setBusy(offer.id);
    setError(undefined);
    try {
      onChosen(await offersApi.choose(job.id, offer.id, offer.quote?.id, getAccessToken()));
    } catch (e) {
      setError(offerErrorMessage(e));
      // Whatever it was, what is shown may be out of date.
      void refresh();
      onChanged();
    } finally {
      setBusy(undefined);
    }
  }

  async function decline(offer: CustomerOffer) {
    setDeclining(undefined);
    setBusy(offer.id);
    setError(undefined);
    try {
      apply((await offersApi.decline(job.id, offer.id, getAccessToken())) ?? []);
      onChanged();
    } catch (e) {
      setError(offerErrorMessage(e));
      void refresh();
    } finally {
      setBusy(undefined);
    }
  }

  const offers = state.status === "done" ? (state.data ?? []) : [];
  return (
    <Section title={t("offers.title")}>
      {state.status === "loading" ? <AppText tone="textMuted">{t("offers.loading")}</AppText> : null}
      {state.status === "error" ? <Notice title={t("offers.cantLoad")}>{authErrorMessage(state.error)}</Notice> : null}
      {state.status === "done" && state.stale ? <StaleNote onRetry={refresh} /> : null}
      {error ? <Notice title={t("offers.nothingChosen")}>{error}</Notice> : null}
      {state.status === "done" && offers.length === 0 ? <AppText tone="textMuted">{t("offers.none")}</AppText> : null}
      <View style={{ gap: space[3] }}>
        {offers.map((o) => (
          <OfferCard
            key={o.id}
            offer={o}
            trade={job.trade}
            busy={busy === o.id}
            disabled={!!busy}
            onMessage={() => open({ pathname: "/job/[id]/offers/[offerId]", params: { id: job.id, offerId: o.id } })}
            onChoose={() => setChoosing(o)}
            onDecline={() => setDeclining(o)}
          />
        ))}
      </View>
      <DangerDialog
        visible={!!choosing}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title={choosing ? t("offers.chooseTitle", { name: choosing.handyman.username }) : t("offers.chooseTitleBlank")}
        message={choosing ? chooseMessage(choosing.handyman.username, choosing.quote) : ""}
        confirmLabel={t("offers.chooseYes")}
        cancelLabel={t("panel.quote.notYet")}
        onConfirm={() => choosing && void choose(choosing)}
        onCancel={() => setChoosing(undefined)}
      />
      <DangerDialog
        visible={!!declining}
        tone="warning"
        armDelayMs={CONFIRM_ARM_MS}
        title={declining ? t("offers.declineTitle", { name: declining.handyman.username }) : t("offers.declineTitleBlank")}
        message={declineMessage()}
        confirmLabel={t("panel.quote.yesDecline")}
        cancelLabel={t("workjob.keepOffer")}
        onConfirm={() => declining && void decline(declining)}
        onCancel={() => setDeclining(undefined)}
      />
    </Section>
  );
}
