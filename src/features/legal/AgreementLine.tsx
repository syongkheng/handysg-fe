import { View } from "react-native";
import { AppText, TextLink } from "@/components";
import { space } from "@/theme";

/**
 * The line that goes directly above the button that records agreement (CONSENT_VERSIONS on the
 * backend), with both documents one tap away. `doing` finishes "By …, you hereby agree".
 */
export function AgreementLine({ doing, onTerms, onPrivacy }: { doing: "signing up" | "continuing"; onTerms: () => void; onPrivacy: () => void }) {
  return (
    <View>
      <AppText variant="sm" tone="textMuted" style={{ textAlign: "center" }}>
        {`By ${doing}, you hereby agree to the Terms and Conditions`}
      </AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: space[5] }}>
        <TextLink label="Terms and Conditions" variant="sm" onPress={onTerms} />
        <TextLink label="Privacy policy" variant="sm" onPress={onPrivacy} />
      </View>
    </View>
  );
}
