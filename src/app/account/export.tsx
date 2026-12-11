import { useState } from "react";
import { View } from "react-native";
import { accountApi, type ExportAccepted, type ExportFormat } from "@/api/account";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, Button, Screen } from "@/components";
import { OptionCard } from "@/features/account/OptionCard";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { useSettingsParent } from "@/features/age/useSettingsParent";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { StepHeader } from "@/features/auth/StepHeader";
import { useGoBack } from "@/hooks/useGoBack";
import { useT } from "@/i18n";
import { space } from "@/theme";

/**
 * Export my data (PDPA access request). The user picks a format; the export is built on the server
 * and emailed to their verified address (over several emails if large), so this page only starts it.
 */
export default function ExportScreen() {
  const { getAccessToken } = useSessionActions();
  const settings = useSettingsParent();
  const { t } = useT();
  const leave = useGoBack(settings.fallbackHref);
  const [format, setFormat] = useState<ExportFormat>("READABLE");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<ExportAccepted>();

  async function onExport() {
    setBusy(true);
    setError(undefined);
    try {
      setDone(await accountApi.requestExport(format, getAccessToken()));
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen header={<AppBar title={t("account.exportMy")} {...settings} />} gap={space[6]}>
      <SignedInOnly>
        <StepHeader icon="mail" title={t("account.exp.title")}>
          {t("account.exp.body")}
        </StepHeader>

        {done ? (
          <>
            <Notice tone="success" title={t("account.exp.requested")}>
              {t("account.exp.requestedBody", { to: done.sentTo })}
            </Notice>
            <Button label={t("common.done")} onPress={leave} />
          </>
        ) : (
          <>
            <View accessibilityRole="radiogroup" accessibilityLabel={t("account.exp.format")} style={{ gap: space[3] }}>
              <OptionCard
                title={t("account.exp.readable")}
                hint={t("account.exp.readableHint")}
                selected={format === "READABLE"}
                onPress={() => setFormat("READABLE")}
              />
              <OptionCard
                title={t("account.exp.stored")}
                hint={t("account.exp.storedHint")}
                selected={format === "STORED"}
                onPress={() => setFormat("STORED")}
              />
            </View>

            <Notice tone="info" title={t("account.exp.takeWhile")}>
              {t("account.exp.takeWhileBody")}
            </Notice>

            {error ? <Notice title={t("account.exp.cantStart")}>{error}</Notice> : null}
            <Button label={t("account.exp.email")} onPress={onExport} loading={busy} />
          </>
        )}
      </SignedInOnly>
    </Screen>
  );
}
