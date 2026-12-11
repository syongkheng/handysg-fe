import { useRouter } from "expo-router";
import { Fragment, type ReactNode } from "react";
import { useSession } from "@/auth/SessionProvider";
import { AppText, Button } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { Notice } from "@/features/auth/Notice";
import { useT } from "@/i18n";
import { handymanAccess } from "@/features/handyman/access";
import { useHandymanApplications } from "@/features/handyman/useHandymanApplications";

type Frame = (content: ReactNode) => ReactNode;

/**
 * Every Work page guards itself with this, so a deep link is safe: only a customer account with an
 * approved (or expired) trade, and no suspension, mounts the children (and so makes requests).
 * Anyone else is told why, inside `frame` (the page's own Screen). The API checks every request;
 * this only decides what shows. `whenSuspended` adds what a suspended handyman can still do here.
 */
export function WorkGate({ frame, children, whenSuspended }: { frame: Frame; children: ReactNode; whenSuspended?: ReactNode }) {
  const session = useSession();
  const { t } = useT();
  if (session.status !== "signedIn") return frame(<SignedInOnly reason="see open jobs">{null}</SignedInOnly>);
  if (session.user.type !== "CUSTOMER") return frame(<AppText tone="textMuted">{t("workjob.gate.cantTake")}</AppText>);
  return (
    <WorkersOnly key={session.user.publicId} frame={frame} whenSuspended={whenSuspended}>
      {children}
    </WorkersOnly>
  );
}

function WorkersOnly({ frame, children, whenSuspended }: { frame: Frame; children: ReactNode; whenSuspended?: ReactNode }) {
  const router = useRouter();
  const { t } = useT();
  const state = useHandymanApplications();
  if (state.status === "loading") return frame(<AppText tone="textMuted">{t("workjob.gate.checking")}</AppText>);
  if (state.status === "error") {
    return frame(
      <>
        <Notice title={t("workjob.gate.cantCheck")}>{state.message}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={state.reload} />
      </>,
    );
  }
  const access = handymanAccess(state.applications);
  if (access === "approved" || access === "lapsed") return <Fragment>{children}</Fragment>;
  if (access === "suspended") {
    return frame(
      <>
        <Notice tone="warning" title={t("workjob.gate.suspendedTitle")}>
          {t("workjob.gate.suspendedBody")}
        </Notice>
        <Button label={t("workjob.gate.seeWhy")} onPress={() => router.push("/handyman")} />
        {whenSuspended}
      </>,
    );
  }
  return frame(
    <>
      <AppText tone="textMuted">{t("workjob.gate.forApproved")}</AppText>
      <Button label={state.applications.length ? t("workjob.gate.viewApplication") : t("workjob.gate.apply")} onPress={() => router.push("/handyman")} />
    </>,
  );
}
