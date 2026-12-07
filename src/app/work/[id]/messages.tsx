import { useLocalSearchParams } from "expo-router";
import { Chat, ChatFrame } from "@/features/chat/ChatScreen";
import { WorkGate } from "@/features/work/WorkGate";

/** The handyman's side of a job's messages. */
export default function HandymanMessagesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <WorkGate
      frame={(content) => (
        <ChatFrame side="HANDYMAN" jobId={id ?? ""}>
          {content}
        </ChatFrame>
      )}
    >
      <Chat key={id} side="HANDYMAN" jobId={id ?? ""} />
    </WorkGate>
  );
}
