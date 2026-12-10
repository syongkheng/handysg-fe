import { useLocalSearchParams } from "expo-router";
import { useSession } from "@/auth/SessionProvider";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { Chat, ChatFrame } from "@/features/chat/ChatScreen";

/** The customer's chat with one handyman who offered on their job, before anyone is chosen. */
export default function OfferMessagesScreen() {
  const { id, offerId } = useLocalSearchParams<{ id: string; offerId: string }>();
  const session = useSession();
  if (session.status !== "signedIn") {
    return (
      <ChatFrame side="CUSTOMER" jobId={id ?? ""}>
        <SignedInOnly reason="see your jobs">{null}</SignedInOnly>
      </ChatFrame>
    );
  }
  // Keyed by account, job and offer, so nothing read for one carries over to another.
  return <Chat key={`${session.user.publicId}:${id}:${offerId}`} side="CUSTOMER" jobId={id ?? ""} offerId={offerId ?? ""} />;
}
