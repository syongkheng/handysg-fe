import { useLocalSearchParams } from "expo-router";
import { useSession } from "@/auth/SessionProvider";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { Chat, ChatFrame } from "@/features/chat/ChatScreen";

/** The customer's side of a job's messages. */
export default function CustomerMessagesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession();
  if (session.status !== "signedIn") {
    return (
      <ChatFrame side="CUSTOMER" jobId={id ?? ""}>
        <SignedInOnly reason="see your jobs">{null}</SignedInOnly>
      </ChatFrame>
    );
  }
  // Keyed by account and job, so nothing read for one carries over to another.
  return <Chat key={`${session.user.publicId}:${id}`} side="CUSTOMER" jobId={id ?? ""} />;
}
