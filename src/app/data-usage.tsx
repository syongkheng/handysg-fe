import { useRouter } from "expo-router";
import { View } from "react-native";
import { AppBar, AppText, Card, Screen } from "@/components";
import { space } from "@/theme";

/**
 * Data Usage Guide, opened from Profile: a plain-language summary of how HandySG handles
 * personal data. It states only what is true today (nothing about features that aren't built).
 * It is not a legal document; the privacy policy holds the full terms. Never add retention
 * periods or other promises here until they are decided.
 */
const SECTIONS: readonly { title: string; body: string }[] = [
  {
    title: "What we collect",
    body: "Your username, email and password, the addresses you save, and the details you add to a job. If you apply to be a handyman, we also collect the trades you apply for and, for plumbers and electricians, your licence numbers and copies of your licences.",
  },
  {
    title: "Who sees your address",
    body: "Handymen can’t accept jobs in the app yet, so none of them can see your address.",
  },
  {
    title: "Who sees your handyman application",
    body: "HandySG staff who review handyman applications can see your username, email, trade, licence number and licence file. What they view and decide is recorded.",
  },
  {
    title: "How we protect it",
    body: "Your addresses are encrypted. Your password is stored only as a one-way hash. Licence documents are kept in private storage. Staff view them through short-lived links; a copy of your data includes them as email attachments.",
  },
  {
    title: "Where it is kept",
    body: "Your data is stored in Singapore.",
  },
  {
    title: "Your choices",
    body: "You can ask us to delete your account or send you a copy of your personal data.",
  },
];

export default function DataUsageScreen() {
  const router = useRouter();
  return (
    <Screen header={<AppBar title="Data Usage Guide" parent="Profile" fallbackHref="/profile" />}>
      <AppText tone="textMuted">A plain-language summary of how HandySG uses your personal data.</AppText>
      {SECTIONS.map((s) => (
        <Card key={s.title} style={{ gap: space[1] }}>
          <AppText variant="md" weight={600} accessibilityRole="header">
            {s.title}
          </AppText>
          <AppText variant="sm" tone="textMuted">
            {s.body}
          </AppText>
        </Card>
      ))}
      <View style={{ gap: space[1] }}>
        <AppText variant="xs" tone="textMuted">
          This guide is a summary. The privacy policy sets out the full terms.
        </AppText>
        <AppText variant="sm" weight={600} tone="link" accessibilityRole="link" onPress={() => router.push({ pathname: "/privacy", params: { from: "data-usage" } })}>
          Read the privacy policy
        </AppText>
      </View>
    </Screen>
  );
}
