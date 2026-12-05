import { View } from "react-native";
import { AppText } from "@/components";
import { LinkRow } from "@/features/settings/LinkRow";
import { RowGroup } from "@/features/settings/RowGroup";
import { space } from "@/theme";

/**
 * Goes directly above the button that records agreement to both documents (CONSENT_VERSIONS on the
 * backend): a short lead, then each document as its own row. `doing` finishes "By …, you agree".
 */
export function AgreementNotice({ doing, onTerms, onPrivacy }: { doing: "signing up" | "continuing"; onTerms: () => void; onPrivacy: () => void }) {
  return (
    <View style={{ gap: space[2] }}>
      <AppText variant="sm" tone="textMuted" style={{ paddingHorizontal: space[1] }}>
        {`By ${doing}, you agree to our:`}
      </AppText>
      <RowGroup>
        <LinkRow label="Terms and Conditions" onPress={onTerms} />
        <LinkRow label="Privacy policy" onPress={onPrivacy} />
      </RowGroup>
    </View>
  );
}
