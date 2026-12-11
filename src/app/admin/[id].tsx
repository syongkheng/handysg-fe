import { useLocalSearchParams } from "expo-router";
import { useCallback, useRef } from "react";
import type { ScrollViewInstance } from "react-native";
import { AppBar, AppText, Button, Card, Screen, StatusPill } from "@/components";
import { AdminOnly } from "@/features/admin/AdminOnly";
import { LicenceDocumentView } from "@/features/admin/LicenceDocumentView";
import { ReviewActions } from "@/features/admin/ReviewActions";
import { Suspension } from "@/features/admin/Suspension";
import { useAdminApplication } from "@/features/admin/useAdminApplication";
import { Notice } from "@/features/auth/Notice";
import { applicationStatusEn } from "@/features/handyman/applicationStatus";
import { Detail } from "@/features/handyman/Detail";
import { formatDate, formatPostedAt, tradeName } from "@/features/jobs/jobFormat.en";
import { space } from "@/theme";

/** The API's public ids: anything else in the address can't be an application, so nothing is asked for. */
const PUBLIC_ID = /^[A-Za-z0-9]{8}$/;

/** One handyman application, for an admin to review. */
export default function AdminApplicationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const scroll = useRef<ScrollViewInstance>(null);
  // The decision is the last thing on the page, so the end is where its panel is.
  const revealEnd = useCallback(() => scroll.current?.scrollToEnd({ animated: true }), []);
  return (
    <Screen header={<AppBar title="Application" parent="Admin" fallbackHref="/admin" />} gap={space[6]} keyboardInsets scrollRef={scroll}>
      <AdminOnly>{typeof id === "string" && PUBLIC_ID.test(id) ? <Application key={id} id={id} revealEnd={revealEnd} /> : <NotFound />}</AdminOnly>
    </Screen>
  );
}

function NotFound() {
  return <Notice title="Application not found">This application doesn’t exist, or it has been removed.</Notice>;
}

function Application({ id, revealEnd }: { id: string; revealEnd: () => void }) {
  const { loaded, failure, load, retry, decided, fail } = useAdminApplication(id);

  if (failure?.kind === "notFound") return <NotFound />;
  if (failure?.kind === "refused") return <Notice title="Couldn’t load the application">{failure.message}</Notice>;
  if (!loaded) {
    if (!failure) return <AppText tone="textMuted">Loading the application…</AppText>;
    return (
      <>
        <Notice title="Couldn’t load the application">{failure.message}</Notice>
        <Button label="Try again" variant="secondary" onPress={retry} />
      </>
    );
  }

  const a = loaded.application;
  const status = applicationStatusEn(a.status);
  return (
    <>
      {failure ? (
        <>
          <Notice title="Couldn’t refresh the application">{failure.message}</Notice>
          <Button label="Try again" variant="secondary" onPress={retry} />
        </>
      ) : null}
      <Card>
        <StatusPill label={status.label} tone={status.tone} icon={status.icon} />
        <Detail label="Full name" value={a.realName ?? "Not given"} />
        <Detail label="Username" value={a.applicant.username} />
        <Detail label="Email" value={a.applicant.email} />
        <Detail label="Trade" value={tradeName(a.trade)} />
        <Detail label="Licence type" value={a.licenceType === "NONE" ? "No licence needed" : a.licenceType} />
        {a.licenceNo ? <Detail label="Licence number" value={a.licenceNo} /> : null}
        <Detail label="Date applied" value={formatPostedAt(a.createdAt)} />
        {a.reviewedAt ? <Detail label="Date reviewed" value={formatPostedAt(a.reviewedAt)} /> : null}
        {a.expiresOn ? <Detail label={a.status === "EXPIRED" ? "Licence was valid until" : "Licence valid until"} value={formatDate(a.expiresOn)} /> : null}
        {a.rejectReason ? <Detail label="Rejection reason" value={a.rejectReason} /> : null}
      </Card>
      <Card>
        <AppText variant="md" weight={600} accessibilityRole="header">
          Licence file
        </AppText>
        {a.document ? (
          <LicenceDocumentView document={a.document} fetchedAt={loaded.fetchedAt} refresh={() => load()} />
        ) : (
          <AppText tone="textMuted">{a.licenceType === "NONE" ? "Locksmiths don’t need a licence file." : "No licence file was attached."}</AppText>
        )}
      </Card>
      <ReviewActions application={a} decided={decided} reload={() => load()} fail={fail} revealEnd={revealEnd} />
      {a.profileStatus === "APPROVED" || a.profileStatus === "SUSPENDED" ? <Suspension application={a} reload={() => void load()} fail={fail} /> : null}
    </>
  );
}
