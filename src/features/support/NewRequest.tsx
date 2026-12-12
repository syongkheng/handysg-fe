import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";
import { DEFAULT_MAX_TEXT, SUPPORT_CATEGORIES, supportApi, type SupportCategory } from "@/api/support";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button, FilterChips, SkeletonList, TextField } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { visibleText } from "@/features/jobs/visibleText";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { SupportNotes } from "./SupportNotes";
import { categoryLabel, supportErrorMessage } from "./supportText";
import { useSupportOptions } from "./useSupportOptions";

const isCategory = (v: unknown): v is SupportCategory => typeof v === "string" && (SUPPORT_CATEGORIES as readonly string[]).includes(v);

/**
 * A new request: a category, an optional link to one of my jobs (only when the page was opened with one, and it can be
 * removed), the message with a counter, the fixed "don't include" wording and the reply aim. The server checks the job.
 */
export function NewRequest({ category: initialCategory, jobId: initialJob }: { category?: string; jobId?: string }) {
  const { t } = useT();
  const router = useRouter();
  const { getAccessToken } = useSessionActions();
  const options = useSupportOptions();
  const [category, setCategory] = useState<SupportCategory | undefined>(isCategory(initialCategory) ? initialCategory : undefined);
  const [jobId, setJobId] = useState(initialJob || undefined);
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);

  if (options === undefined) return <SkeletonList label={t("support.loading")} count={1} />;
  if (options === null) return <AppText tone="textMuted">{t("support.off")}</AppText>;
  const max = options.maxTextLength > 0 ? options.maxTextLength : DEFAULT_MAX_TEXT;
  const categories = SUPPORT_CATEGORIES.filter((c) => options.categories.includes(c));
  const blank = visibleText(text).length === 0;

  async function send() {
    setTried(true);
    if (!category || blank || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const thread = await supportApi.create({ category, ...(jobId ? { jobId } : {}), text: text.trim() }, getAccessToken());
      router.replace({ pathname: "/support/[id]", params: { id: thread.request.id } });
    } catch (e) {
      setError(supportErrorMessage(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <AppText variant="sm" tone="textMuted">
        {t("support.reportHint")}
      </AppText>
      <View style={{ gap: space[2] }}>
        <AppText variant="md" weight={600} accessibilityRole="header">
          {t("support.new.category")}
        </AppText>
        <FilterChips label={t("support.new.categoryLabel")} options={categories.map((c) => ({ value: c, label: categoryLabel(c) }))} value={category} onChange={setCategory} disabled={busy} />
        {tried && !category ? (
          <AppText variant="sm" tone="danger" accessibilityLiveRegion="polite">
            {t("support.new.err.category")}
          </AppText>
        ) : null}
      </View>
      {jobId ? (
        <View style={{ gap: space[1] }}>
          <AppText tone="textMuted">{t("support.new.aboutJob")}</AppText>
          <Button label={t("support.new.removeJob")} variant="secondary" onPress={() => setJobId(undefined)} disabled={busy} />
        </View>
      ) : null}
      <SupportNotes options={options} />
      <View style={{ gap: space[1] }}>
        <TextField
          label={t("support.new.message")}
          value={text}
          onChangeText={(v) => setText(v.slice(0, max))}
          multiline
          rows={5}
          maxLength={max}
          editable={!busy}
          error={tried && blank ? t("support.new.err.text") : undefined}
        />
        <AppText variant="xs" tone="textMuted" style={{ textAlign: "right" }}>
          {t("support.new.counter", { count: String(text.length), max: String(max) })}
        </AppText>
      </View>
      {error ? <Notice title={t("support.err.title")}>{error}</Notice> : null}
      <Button label={t("support.new.send")} loading={busy} onPress={send} />
    </>
  );
}
