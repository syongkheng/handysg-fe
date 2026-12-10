import * as Linking from "expo-linking";
import { useState } from "react";
import { View } from "react-native";
import type { SgAddress } from "@/api/auth";
import type { HandymanJob } from "@/api/handymanJobs";
import { AppText, Button, Card } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { formatAddress } from "@/features/jobs/jobFormat";
import { RatingLine } from "@/features/jobs/RatingLine";
import { useT } from "@/i18n";
import { space } from "@/theme";

/** Only the postal code goes to the map: never the unit number. */
export const mapsUrl = (postalCode: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Singapore ${postalCode}`)}`;

/** Where the job is, for the handyman who holds it. */
export function AddressCard({ address, customer }: { address: SgAddress; customer: HandymanJob["customer"] }) {
  const { t } = useT();
  const [failed, setFailed] = useState(false);
  return (
    <Card>
      <View style={{ gap: space[1] }}>
        <AppText weight={600}>{formatAddress(address)}</AppText>
        {address.line2 ? <AppText tone="textMuted">{address.line2}</AppText> : null}
        <AppText tone="textMuted">{`Singapore ${address.postalCode}`}</AppText>
      </View>
      <View style={{ gap: space[1] }}>
        <AppText tone="textMuted">{`Customer: ${customer?.username ?? "account deleted"}`}</AppText>
        {customer?.rating ? <RatingLine rating={customer.rating} who={t("panel.rating.customer")} /> : null}
      </View>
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
