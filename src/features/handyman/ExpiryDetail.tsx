import type { HandymanApplication } from "@/api/handyman";
import { AppText } from "@/components";
import { Detail } from "./Detail";
import { expiryWords } from "./licenceExpiry";

/** Until when a licence is valid, with what to know once that's near or past. Nothing without a date. */
export function ExpiryDetail({ application }: { application: HandymanApplication }) {
  const words = expiryWords(application);
  if (!words) return null;
  return (
    <>
      <Detail label={words.label} value={words.value} />
      {words.note ? (
        <AppText variant="sm" tone={words.urgent ? "warningText" : "textMuted"}>
          {words.note}
        </AppText>
      ) : null}
    </>
  );
}
