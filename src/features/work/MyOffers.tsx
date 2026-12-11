import { useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { handymanJobsApi, type MyOffer } from "@/api/handymanJobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, Card, EmptyState, SkeletonList, StatusPill, useRegisterRefresh } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { CollapsibleSection } from "@/features/jobs/CollapsibleSection";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { formatFee, jobTitle, tradeName, whenLabel } from "@/features/jobs/jobFormat";
import { StaleNote } from "@/features/jobs/StaleNote";
import { useOpenOnce } from "@/hooks/useOpenOnce";
import { t as tg, useT } from "@/i18n";
import { space } from "@/theme";
import { etaText, offerErrorMessage, offerOutcome, withdrawMessage, withdrawTitle } from "./offerText";
import { QuoteForm } from "./QuoteForm";
import { refreshAvailableCount } from "./useAvailableCount";
import { useRecheckAccess } from "./useRecheckAccess";
import type { useMyOffers } from "./useMyOffers";

type Offers = ReturnType<typeof useMyOffers>;
const OUTCOMES = { CHOSEN: 1, NOT_CHOSEN: 1, DECLINED: 1, WITHDRAWN: 1 };

/** The handyman's offers: the ones waiting for the customer, then the closed ones folded away. Never an address or a count of other offers. */
export function MyOffers({ offers }: { offers: Offers }) {
  const { state, refresh, reload } = offers;
  const { t } = useT();
  const { getAccessToken } = useSessionActions();
  const open = useOpenOnce();
  const [quoting, setQuoting] = useState<string>();
  const [withdrawing, setWithdrawing] = useState<string>();
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<{ title: string; message: string }>();
  const [pastOpen, setPastOpen] = useState(false);

  useRegisterRefresh(refresh);
  useRecheckAccess(state.status === "error" ? state.error : undefined);

  if (state.status === "loading") return <SkeletonList label={t("offers.my.loading")} />;
  if (state.status === "error") {
    return (
      <>
        <Notice title={t("offers.my.cantLoad")}>{authErrorMessage(state.error)}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={reload} />
      </>
    );
  }
  const all = state.data ?? [];
  const waiting = all.filter((o) => o.status === "ACTIVE");
  const past = all.filter((o) => o.status !== "ACTIVE");
  const quotingOffer = waiting.find((o) => o.job.id === quoting);
  const withdrawingOffer = waiting.find((o) => o.job.id === withdrawing);

  async function withdraw(offer: MyOffer) {
    setWithdrawing(undefined);
    if (busy) return;
    setBusy(offer.job.id);
    setError(undefined);
    try {
      await handymanJobsApi.withdrawOffer(offer.job.id, getAccessToken());
      refreshAvailableCount();
    } catch (e) {
      setError({ title: t("workjob.failed.withdraw"), message: offerErrorMessage(e) });
    } finally {
      setBusy(undefined);
      void refresh();
    }
  }

  if (quotingOffer) {
    return (
      <QuoteForm
        job={{ callOutFeeCents: quotingOffer.job.callOutFeeCents, quote: quotingOffer.quote, approvedQuote: null }}
        onClose={() => setQuoting(undefined)}
        onSend={async (input) => {
          try {
            await handymanJobsApi.offerQuote(quotingOffer.job.id, input, getAccessToken());
          } catch (e) {
            void refresh();
            // The form shows an ApiError's message: say it in our words.
            throw e instanceof ApiError && e.httpStatus !== 400 ? new ApiError(e.httpStatus, e.code, offerErrorMessage(e), e.fieldName, e.typeOfError) : e;
          }
          setQuoting(undefined);
          void refresh();
        }}
      />
    );
  }

  return (
    <>
      {state.stale ? <StaleNote onRetry={refresh} /> : null}
      {error ? <Notice title={error.title}>{error.message}</Notice> : null}
      {all.length === 0 ? (
        <EmptyState icon="briefcase" title={t("offers.my.none")}>
          {t("offers.my.noneBody")}
        </EmptyState>
      ) : null}
      {waiting.length > 0 ? (
        <View style={{ gap: space[3] }}>
          <AppText variant="md" weight={600} accessibilityRole="header">
            {t("offers.my.waiting")}
          </AppText>
          {waiting.map((o) => (
            <WaitingOffer key={o.id} offer={o} busy={busy === o.job.id} onQuote={() => setQuoting(o.job.id)} onWithdraw={() => setWithdrawing(o.job.id)} />
          ))}
        </View>
      ) : null}
      {past.length > 0 ? (
        <CollapsibleSection title={t("offers.my.past", { n: String(past.length) })} expanded={pastOpen} onToggle={() => setPastOpen((v) => !v)}>
          <View style={{ gap: space[3] }}>
            {past.map((o) => (
              <PastOffer key={o.id} offer={o} onOpen={() => open({ pathname: "/work/[id]", params: { id: o.job.id } })} />
            ))}
          </View>
        </CollapsibleSection>
      ) : null}
      <DangerDialog
        visible={!!withdrawingOffer}
        tone="warning"
        armDelayMs={CONFIRM_ARM_MS}
        title={withdrawTitle()}
        message={withdrawMessage()}
        confirmLabel={t("workjob.withdrawDlg.yes")}
        cancelLabel={t("workjob.keepOffer")}
        onConfirm={() => withdrawingOffer && void withdraw(withdrawingOffer)}
        onCancel={() => setWithdrawing(undefined)}
      />
    </>
  );
}

function Summary({ offer }: { offer: MyOffer }) {
  const { t } = useT();
  const { job } = offer;
  return (
    <View style={{ gap: space[1] }}>
      <AppText variant="xs" tone="textMuted">
        {t("offers.my.tradeArea", { trade: tradeName(job.trade), area: job.area })}
      </AppText>
      <AppText weight={600} numberOfLines={2}>
        {jobTitle(job.description)}
      </AppText>
      <AppText variant="sm" tone="textMuted">
        {whenLabel(job)}
      </AppText>
    </View>
  );
}

function quoteLine(offer: MyOffer): string {
  const q = offer.quote;
  if (!q) return tg("offers.quote.none");
  return tg(q.status === "APPROVED" ? "offers.my.quoteApproved" : "offers.my.yourQuote", { total: formatFee(q.totalCents) });
}

function WaitingOffer({ offer, busy, onQuote, onWithdraw }: { offer: MyOffer; busy: boolean; onQuote: () => void; onWithdraw: () => void }) {
  const { t } = useT();
  const title = jobTitle(offer.job.description);
  return (
    <Card>
      <Summary offer={offer} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
        <StatusPill label={t("offers.my.waiting")} tone="info" />
      </View>
      {offer.etaMinutes ? (
        <AppText variant="sm">{t("offers.my.youSaid", { eta: etaText(offer.etaMinutes) })}</AppText>
      ) : null}
      <AppText variant="sm" weight={600}>
        {quoteLine(offer)}
      </AppText>
      <Button
        label={offer.quote ? t("offers.my.changeQuote") : t("workjob.sendQuote")}
        variant="secondary"
        accessibilityLabel={t(offer.quote ? "offers.my.changeQuoteFor" : "offers.my.sendQuoteFor", { title })}
        onPress={onQuote}
        disabled={busy}
      />
      <Button label={t("workjob.withdrawOffer")} variant="warning" accessibilityLabel={t("offers.my.withdrawFor", { title })} onPress={onWithdraw} loading={busy} />
    </Card>
  );
}

function PastOffer({ offer, onOpen }: { offer: MyOffer; onOpen: () => void }) {
  const { t } = useT();
  const outcome = offer.status !== "ACTIVE" && offer.status in OUTCOMES ? offerOutcome(offer.status as Exclude<MyOffer["status"], "ACTIVE">) : t("offers.my.closed");
  const chosen = offer.status === "CHOSEN";
  return (
    <Card>
      <Summary offer={offer} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
        <StatusPill label={outcome} tone={chosen ? "success" : "neutral"} icon={chosen ? "checkCircle" : "close"} />
      </View>
      {chosen ? <Button label={t("offers.my.openJob")} variant="secondary" accessibilityLabel={t("offers.my.openJobFor", { title: jobTitle(offer.job.description) })} onPress={onOpen} /> : null}
    </Card>
  );
}
