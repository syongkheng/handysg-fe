import { useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { reportsApi, REPORT_DETAILS_MAX, REPORT_DETAILS_MIN, type ReportCategory } from "@/api/reports";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Card, Screen, TextField } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { OptionCard } from "@/features/account/OptionCard";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { StepHeader } from "@/features/auth/StepHeader";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import type { JobSide } from "@/features/jobs/jobFormat";
import { visibleText } from "@/features/jobs/visibleText";
import { useGoBack } from "@/hooks/useGoBack";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { reportCategories } from "./categories";

const jobHref = (side: JobSide, id: string) => ({ pathname: side === "HANDYMAN" ? "/work/[id]" : "/job/[id]", params: { id } }) as const;

/**
 * Report a problem with a job, from either side. Not behind the Work guard: a handyman can report
 * even when suspended or lapsed. The server checks the job is theirs.
 */
export function ReportScreen({ side }: { side: JobSide }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession();
  const { t } = useT();
  return (
    <Screen header={<AppBar title={t("report.title")} action="close" fallbackHref={jobHref(side, id ?? "")} />} gap={space[6]} keyboardInsets>
      <SignedInOnly reason="see your jobs">
        <ReportForm key={`${session.status === "signedIn" ? session.user.publicId : ""}:${id}`} side={side} jobId={id ?? ""} />
      </SignedInOnly>
    </Screen>
  );
}

function ReportForm({ side, jobId }: { side: JobSide; jobId: string }) {
  const { getAccessToken } = useSessionActions();
  const { t } = useT();
  const leave = useGoBack(jobHref(side, jobId));
  const [category, setCategory] = useState<ReportCategory>();
  const [details, setDetails] = useState("");
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  /** How it ended: sent now, or one of mine was already open. */
  const [ended, setEnded] = useState<"sent" | "already">();
  const inFlight = useRef(false);

  const short = visibleText(details).length < REPORT_DETAILS_MIN;
  const fieldError = tried && short ? t("report.tooShort", { min: String(REPORT_DETAILS_MIN) }) : undefined;

  async function send() {
    setConfirming(false);
    if (!category || short || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await reportsApi.send(side, jobId, category, details.trim(), getAccessToken());
      setEnded("sent");
    } catch (e) {
      if (e instanceof ApiError && e.code === "report_open") setEnded("already");
      else if (e instanceof ApiError && e.code === "job_state_changed") setError(t("report.notAccepted"));
      else if (e instanceof ApiError && e.httpStatus === 404) setError(t("report.notAvailable"));
      else if (e instanceof ApiError && e.code === "too_many_requests") setError(t("report.tooMany"));
      else setError(authErrorMessage(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (ended) {
    return (
      <>
        <StepHeader icon="checkCircle" title={ended === "sent" ? t("report.sentTitle") : t("report.alreadyTitle")}>
          {ended === "sent" ? t("report.sentBody") : t("report.alreadyBody")}
        </StepHeader>
        <Button label={t("report.backToJob")} onPress={leave} />
      </>
    );
  }

  return (
    <>
      <StepHeader icon="alert" title={t("report.whatWrong")}>
        {t("report.onlyStaff")}
      </StepHeader>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("report.whatWrong")} style={{ gap: space[3] }}>
        {reportCategories(side).map((c) => (
          <OptionCard key={c.value} title={c.title} hint={c.hint} selected={category === c.value} onPress={() => setCategory(c.value)} disabled={busy} />
        ))}
      </View>
      {category === "SAFETY" ? (
        <Notice tone="warning" title={t("report.dangerTitle")}>
          {t("report.dangerBody")}
        </Notice>
      ) : null}
      <Card>
        <TextField
          label={t("report.whatHappened")}
          value={details}
          onChangeText={(text) => {
            setDetails(text.slice(0, REPORT_DETAILS_MAX));
            setError(undefined);
          }}
          multiline
          maxLength={REPORT_DETAILS_MAX}
          editable={!busy}
          error={fieldError}
          helper={`${details.length}/${REPORT_DETAILS_MAX}`}
        />
      </Card>
      {category ? null : (
        <AppText variant="xs" tone="textMuted">
          {t("report.pickFirst")}
        </AppText>
      )}
      {error ? <Notice title={t("report.cantSend")}>{error}</Notice> : null}
      <Button
        label={t("report.send")}
        onPress={() => {
          setTried(true);
          if (!short) setConfirming(true);
        }}
        disabled={!category}
        loading={busy}
      />
      <DangerDialog
        visible={confirming}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title={t("report.dlgTitle")}
        message={t("report.dlgMsg")}
        confirmLabel={t("report.dlgYes")}
        cancelLabel={t("workjob.notYet")}
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
