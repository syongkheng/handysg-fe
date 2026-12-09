import { useState } from "react";
import { Linking, View } from "react-native";
import { Button } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { space } from "@/theme";
import type { TravelSharing } from "./useTravelSharing";

/** Tells a handyman on the way whether the customer can see where they are, and how to fix it if not. */
export function TravelSharingNotice({ sharing, onRetry }: { sharing: TravelSharing; onRetry: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  if (sharing.status === "none") return null;

  const settings = <Button label="Open settings" variant="secondary" height="compact" onPress={() => void Linking.openSettings()} />;
  if (sharing.status === "sharing") {
    return sharing.mode === "background" ? (
      <Notice tone="info" title="Sharing your location">
        Your customer can see where you are until you arrive. This works with your screen off.
      </Notice>
    ) : (
      <View style={{ gap: space[2] }}>
        <Notice tone="info" title="Sharing only while HandySG is open">
          {"Your customer sees where you are while the app is open. To share with your screen off, set location to “Always” for HandySG in your settings."}
        </Notice>
        {settings}
      </View>
    );
  }

  const text =
    sharing.reason === "services_off"
      ? "Location is switched off on your phone. You can still carry on, and your customer is told you aren’t sharing."
      : sharing.reason === "denied"
        ? "You haven’t allowed HandySG to use your location. You can still carry on, and your customer is told you aren’t sharing."
        : "We couldn’t start sharing your location. You can still carry on, and your customer is told you aren’t sharing.";
  return (
    <View style={{ gap: space[2] }}>
      <Notice tone="info" title="Your customer can’t see where you are">
        {text}
      </Notice>
      {sharing.reason === "services_off" || (sharing.reason === "denied" && !sharing.canAskAgain) ? (
        settings
      ) : (
        <Button
          label="Share my location"
          variant="secondary"
          height="compact"
          loading={asking}
          onPress={() => {
            setAsking(true);
            void onRetry().finally(() => setAsking(false));
          }}
        />
      )}
    </View>
  );
}
