import * as Linking from "expo-linking";
import { useState } from "react";
import { View } from "react-native";
import type { SgAddress } from "@/api/auth";
import { AppText, Button, Card } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { formatAddress } from "@/features/jobs/jobFormat";
import { space } from "@/theme";

/** Only the postal code goes to the map: never the unit number. */
export const mapsUrl = (postalCode: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Singapore ${postalCode}`)}`;

/** Where the job is, for the handyman who holds it. */
export function AddressCard({ address, customer }: { address: SgAddress; customer: string | null }) {
  const [failed, setFailed] = useState(false);
  return (
    <Card>
      <View style={{ gap: space[1] }}>
        <AppText weight={600}>{formatAddress(address)}</AppText>
        {address.line2 ? <AppText tone="textMuted">{address.line2}</AppText> : null}
        <AppText tone="textMuted">{`Singapore ${address.postalCode}`}</AppText>
      </View>
      <AppText tone="textMuted">{`Customer: ${customer ?? "account deleted"}`}</AppText>
      <Button
        label="Open in Maps"
        variant="secondary"
        height="compact"
        onPress={() => {
          setFailed(false);
          Linking.openURL(mapsUrl(address.postalCode)).catch(() => setFailed(true));
        }}
      />
      {failed ? <Notice title="Couldn’t open Maps">{`Search for ${address.postalCode} in your maps app.`}</Notice> : null}
      <AppText variant="xs" tone="textMuted">
        Maps only receives the postal code.
      </AppText>
    </Card>
  );
}
