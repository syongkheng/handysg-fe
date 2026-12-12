import { useLocalSearchParams } from "expo-router";
import { AppBar, AppText, Button, Screen, SkeletonList } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { Notice } from "@/features/auth/Notice";
import { ThreadView } from "@/features/support/ThreadView";
import { useSupportThread } from "@/features/support/useSupportThread";
import { useT } from "@/i18n";
import { space } from "@/theme";

/** One of my support requests. */
export default function SupportThreadScreen() {
  const { t } = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen header={<AppBar title={t("support.thread.title")} parent={t("support.title")} fallbackHref="/support" />} gap={space[6]} keyboardInsets>
      <SignedInOnly reason="contact support">
        <Thread key={id} id={id ?? ""} />
      </SignedInOnly>
    </Screen>
  );
}

function Thread({ id }: { id: string }) {
  const { t } = useT();
  const { state, reload, replace } = useSupportThread(id);
  if (state.status === "loading") return <SkeletonList label={t("support.thread.loading")} count={2} />;
  if (state.status === "missing") return <AppText tone="textMuted">{t("support.thread.unavailable")}</AppText>;
  if (state.status === "error") {
    return (
      <>
        <Notice title={t("support.thread.cantLoad")}>{state.message}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={reload} />
      </>
    );
  }
  return <ThreadView thread={state.thread} onChange={replace} onStale={reload} />;
}
