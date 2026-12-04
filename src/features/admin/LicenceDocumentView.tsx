import { useRef, useState } from "react";
import { Image, Linking, Platform, ScrollView, View } from "react-native";
import { documentUrl, type LicenceDocument } from "@/api/admin";
import { AppText, Button } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { formatFileSize } from "@/features/handyman/licenceFile";
import { radius, space, useTheme } from "@/theme";
import type { LoadedApplication } from "./useAdminApplication";

const TYPE_NAMES: Record<string, string> = { "image/jpeg": "JPG image", "image/png": "PNG image", "application/pdf": "PDF" };

/** A link this close to running out is replaced before it's used. */
const EXPIRY_MARGIN_MS = 10_000;

/** Fetches the application again, which brings a new link to its document. */
type Refresh = () => Promise<LoadedApplication | undefined>;

/**
 * Design system "File preview": a licence document's type and size, then the photo itself (pinch to
 * zoom on iOS) or, for a PDF, a button that opens it in the phone's browser. The link works for a
 * few minutes only, and anyone holding it can use it: never log it.
 */
export function LicenceDocumentView({ document, fetchedAt, refresh }: { document: LicenceDocument; fetchedAt: number; refresh: Refresh }) {
  const meta = [TYPE_NAMES[document.mime ?? ""] ?? "Unknown type", document.size === null ? undefined : formatFileSize(document.size)].filter(Boolean).join(" · ");
  return (
    <View style={{ gap: space[3] }}>
      <AppText tone="textMuted">{meta}</AppText>
      {document.mime === "image/jpeg" || document.mime === "image/png" ? (
        <Photo url={documentUrl(document.url)} refresh={refresh} />
      ) : document.mime === "application/pdf" ? (
        <Pdf document={document} fetchedAt={fetchedAt} refresh={refresh} />
      ) : (
        <Notice tone="info">This kind of file can’t be opened here.</Notice>
      )}
    </View>
  );
}

function Photo({ url, refresh }: { url: string; refresh: Refresh }) {
  const { color } = useTheme();
  const [brokenUrl, setBrokenUrl] = useState<string>();
  // One new link by itself after a failure (it may just have run out); after that, only when asked.
  const renewed = useRef(false);

  async function failed() {
    if (renewed.current) return setBrokenUrl(url);
    renewed.current = true;
    if (!(await refresh())) setBrokenUrl(url);
  }

  if (brokenUrl === url) {
    return (
      <>
        <Notice title="Couldn’t load the photo">The file may be missing, or the connection dropped.</Notice>
        <Button
          label="Try again"
          variant="secondary"
          onPress={async () => {
            if (await refresh()) setBrokenUrl(undefined);
          }}
        />
      </>
    );
  }

  const frame = { width: "100%", aspectRatio: 3 / 4 } as const;
  return (
    <ScrollView
      maximumZoomScale={4}
      minimumZoomScale={1}
      nestedScrollEnabled
      style={[frame, { borderRadius: radius.md, borderWidth: 1, borderColor: color.border, backgroundColor: color.surfaceMuted }]}
    >
      <Image
        key={url}
        source={{ uri: url }}
        resizeMode="contain"
        accessible
        accessibilityLabel="Licence photo"
        onLoad={() => {
          renewed.current = false;
        }}
        onError={() => void failed()}
        style={frame}
      />
    </ScrollView>
  );
}

function Pdf({ document, fetchedAt, refresh }: { document: LicenceDocument; fetchedAt: number; refresh: Refresh }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "info" | "danger"; text: string }>();
  const working = useRef(false);

  const openUrl = (url: string) => Linking.openURL(documentUrl(url)).catch(() => setNote({ tone: "danger", text: "Couldn’t open the PDF. Try again." }));

  async function open() {
    if (working.current) return;
    setNote(undefined);
    // Opened straight from the tap while the link is good: a browser blocks windows opened later.
    if (Date.now() - fetchedAt < document.expiresInSeconds * 1000 - EXPIRY_MARGIN_MS) return void openUrl(document.url);
    working.current = true;
    setBusy(true);
    const fresh = (await refresh())?.application.document;
    working.current = false;
    setBusy(false);
    if (!fresh) return;
    if (Platform.OS === "web") setNote({ tone: "info", text: "The link had run out, so there’s a new one. Press Open PDF again." });
    else await openUrl(fresh.url);
  }

  return (
    <>
      <Button label="Open PDF" accessibilityHint="Opens in your browser" variant="secondary" onPress={open} loading={busy} />
      {note ? <Notice tone={note.tone}>{note.text}</Notice> : null}
    </>
  );
}
