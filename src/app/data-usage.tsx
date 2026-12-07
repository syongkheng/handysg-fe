import { useRouter } from "expo-router";
import { View } from "react-native";
import { AppBar, AppText, Screen } from "@/components";
import {
  HOW_WE_PROTECT,
  JOB_PHOTOS,
  JOB_UPDATES,
  LIVE_LOCATION,
  MESSAGES,
  NEW_TIMES,
  PAYMENT,
  PROBLEM_REPORTS,
  RATINGS,
  STAFF_ACTIONS,
  STANDBY,
  WHAT_CUSTOMERS_SEE,
  WHAT_WE_COLLECT,
  WHO_SEES_ADDRESS,
  WHO_SEES_APPLICATION,
  type LegalSection,
} from "@/features/legal/content";
import { LegalSections } from "@/features/legal/LegalSections";
import { space } from "@/theme";

/**
 * Data Usage Guide, opened from Profile: a plain-language summary of how HandySG handles
 * personal data. It states only what is true today (nothing about features that aren't built).
 * It is not a legal document; the privacy policy says more (the two share facts, see
 * features/legal/content.ts). Never add retention periods or other promises here until they are
 * decided.
 */
const SECTIONS: readonly LegalSection[] = [
  WHAT_WE_COLLECT,
  WHO_SEES_ADDRESS,
  WHAT_CUSTOMERS_SEE,
  WHO_SEES_APPLICATION,
  JOB_PHOTOS,
  MESSAGES,
  NEW_TIMES,
  RATINGS,
  STANDBY,
  LIVE_LOCATION,
  PROBLEM_REPORTS,
  STAFF_ACTIONS,
  JOB_UPDATES,
  HOW_WE_PROTECT,
  PAYMENT,
  { title: "Where it is kept", body: "Your data is stored in Singapore." },
  { title: "Your choices", body: "You can ask us to delete your account or send you a copy of your personal data. You can also delete saved addresses, and change or reset your password." },
];

export default function DataUsageScreen() {
  const router = useRouter();
  return (
    <Screen header={<AppBar title="Data Usage Guide" parent="Profile" fallbackHref="/profile" />}>
      <AppText tone="textMuted">A plain-language summary of how HandySG uses your personal data.</AppText>
      <LegalSections sections={SECTIONS} />
      <View style={{ gap: space[1] }}>
        <AppText variant="xs" tone="textMuted">
          This guide is a summary. The privacy policy says more.
        </AppText>
        <AppText variant="sm" weight={600} tone="link" accessibilityRole="link" onPress={() => router.push({ pathname: "/privacy", params: { from: "data-usage" } })}>
          Read the privacy policy
        </AppText>
      </View>
    </Screen>
  );
}
