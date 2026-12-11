import { useState } from "react";
import { View } from "react-native";
import { AppText, Button, TextLink } from "@/components";
import { useT } from "@/i18n";
import { radius, space, useTheme } from "@/theme";
import { formatFileSize, pickLicenceDocument, pickLicencePhoto, type LicenceFile, type PickResult } from "./licenceFile";

/**
 * Design system "File field": a label over "Choose photo" / "Choose file"; once picked, the file's
 * name and size with "Remove". A hint or error sits underneath.
 */
export function LicenceFileField({
  file,
  onChange,
  onError,
  error,
  disabled = false,
}: {
  file?: LicenceFile;
  onChange: (file: LicenceFile | undefined) => void;
  /** The picked file can't be used. Whatever was chosen before is left as it is. */
  onError: (message: string) => void;
  error?: string;
  disabled?: boolean;
}) {
  const { color } = useTheme();
  const { t } = useT();
  const [picking, setPicking] = useState(false);

  async function pick(from: () => Promise<PickResult>) {
    // Only one system picker can be open at a time.
    if (picking) return;
    setPicking(true);
    const result = await from();
    setPicking(false);
    if (!result) return;
    if ("error" in result) onError(result.error);
    else onChange(result.file);
  }

  return (
    <View style={{ gap: space[1] }}>
      <AppText variant="sm" weight={600}>
        {t("handyman.file.title")}
      </AppText>
      {file ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: space[3],
            paddingVertical: space[1],
            paddingHorizontal: space[3],
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: error ? color.danger : color.borderStrong,
            backgroundColor: color.surface,
          }}
        >
          <View style={{ flex: 1 }}>
            <AppText numberOfLines={1} ellipsizeMode="middle">
              {file.name}
            </AppText>
            <AppText variant="xs" tone="textMuted">
              {formatFileSize(file.size)}
            </AppText>
          </View>
          <TextLink label={t("handyman.file.remove")} accessibilityLabel={t("handyman.file.removeFile")} disabled={disabled} onPress={() => onChange(undefined)} />
        </View>
      ) : (
        <View style={{ flexDirection: "row", gap: space[3] }}>
          <View style={{ flex: 1 }}>
            <Button label={t("handyman.file.choosePhoto")} variant="secondary" height="compact" disabled={disabled || picking} onPress={() => void pick(pickLicencePhoto)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label={t("handyman.file.chooseFile")} variant="secondary" height="compact" disabled={disabled || picking} onPress={() => void pick(pickLicenceDocument)} />
          </View>
        </View>
      )}
      <AppText variant="xs" tone={error ? "danger" : "textMuted"} accessibilityLiveRegion={error ? "polite" : "none"}>
        {error ?? t("handyman.file.hint")}
      </AppText>
    </View>
  );
}
