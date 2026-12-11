import { useEffect, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { preferencesApi, type HandymanPreferences } from "@/api/preferences";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, BottomBar, Button, Card, Checkbox, Screen, Section, TextLink } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { districtsMeaning, standbyMeaning } from "@/features/work/preferencesText";
import { useRecheckAccess } from "@/features/work/useRecheckAccess";
import { WorkGate } from "@/features/work/WorkGate";
import { useT } from "@/i18n";
import { space } from "@/theme";

function Frame({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const { t } = useT();
  return (
    <Screen header={<AppBar title={t("workjob.prefs.title")} parent={t("nav.work")} fallbackHref="/work" />} gap={space[6]} edges={footer ? ["left", "right"] : undefined} footer={footer} footerFlush>
      {children}
    </Screen>
  );
}

const frame = (content: ReactNode) => <Frame>{content}</Frame>;

/** Standby emails for urgent jobs, and the districts a handyman would rather work in. */
export default function PreferencesScreen() {
  return (
    <WorkGate frame={frame}>
      <Preferences />
    </WorkGate>
  );
}

type Choice = Pick<HandymanPreferences, "onStandby" | "districts">;

const same = (a: Choice, b: Choice) => a.onStandby === b.onStandby && a.districts.join() === b.districts.join();

function Preferences() {
  const { t, tn } = useT();
  const { getAccessToken } = useSessionActions();
  const [saved, setSaved] = useState<HandymanPreferences>();
  /** What's been changed and not saved yet. */
  const [draft, setDraft] = useState<Choice>();
  const [failure, setFailure] = useState<unknown>();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const [justSaved, setJustSaved] = useState(false);
  const inFlight = useRef(false);
  useRecheckAccess(failure);

  // Loaded once: nothing else changes these, and a reload must never undo what's being chosen.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    preferencesApi
      .get(getAccessToken())
      .then((p) => live && setSaved(p))
      .catch((e) => live && setFailure(e));
    return () => {
      live = false;
    };
  }, [getAccessToken, attempt]);

  if (!saved) {
    return frame(
      failure ? (
        <>
          <Notice title={t("workjob.prefs.cantLoad")}>{authErrorMessage(failure)}</Notice>
          <Button
            label={t("common.tryAgain")}
            variant="secondary"
            onPress={() => {
              setFailure(undefined);
              setAttempt((n) => n + 1);
            }}
          />
        </>
      ) : (
        <AppText tone="textMuted">{t("common.loading")}</AppText>
      ),
    );
  }

  const choice: Choice = draft ?? saved;
  const dirty = !!draft && !same(draft, saved);
  const change = (next: Partial<Choice>) => {
    setDraft({ onStandby: choice.onStandby, districts: choice.districts, ...next });
    setJustSaved(false);
    setSaveError(undefined);
  };
  const toggle = (district: number, on: boolean) => change({ districts: (on ? [...choice.districts, district] : choice.districts.filter((d) => d !== district)).sort((a, b) => a - b) });

  async function save() {
    if (inFlight.current || !draft) return;
    inFlight.current = true;
    setSaving(true);
    setSaveError(undefined);
    try {
      setSaved(await preferencesApi.save({ onStandby: draft.onStandby, districts: draft.districts }, getAccessToken()));
      setDraft(undefined);
      setJustSaved(true);
    } catch (e) {
      setSaveError(authErrorMessage(e));
      if (e instanceof ApiError && e.httpStatus === 403) setFailure(e);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  const count = choice.districts.length;
  return (
    <Frame
      footer={
        <BottomBar>
          {saveError ? <Notice title={t("jobs.cantSave")}>{saveError}</Notice> : null}
          {justSaved ? <Notice tone="success">{t("workjob.prefs.saved")}</Notice> : null}
          {dirty ? (
            <AppText variant="xs" tone="textMuted" accessibilityLiveRegion="polite">
              {t("workjob.prefs.notSaved")}
            </AppText>
          ) : null}
          <Button label={t("common.save")} onPress={() => void save()} disabled={!dirty} loading={saving} />
        </BottomBar>
      }
    >
      <Section title={t("workjob.prefs.standby")}>
        <Card>
          <Checkbox label={t("workjob.prefs.emailMe")} checked={choice.onStandby} onChange={(onStandby) => change({ onStandby })} disabled={saving} />
          {standbyMeaning(saved.alertEmailMinutes).map((line) => (
            <AppText key={line} variant="sm" tone="textMuted">
              {line}
            </AppText>
          ))}
        </Card>
      </Section>
      <Section title={t("workjob.prefs.districts")}>
        <AppText variant="sm" tone="textMuted">
          {districtsMeaning()}
        </AppText>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: space[3] }}>
          <AppText weight={600}>{count === 0 ? t("workjob.prefs.noneChosen") : t("workjob.prefs.nChosen", { count })}</AppText>
          {count > 0 ? <TextLink label={t("workjob.prefs.clearAll")} onPress={() => change({ districts: [] })} disabled={saving} /> : null}
        </View>
        <Card style={{ gap: space[2] }}>
          {saved.allDistricts.map((d) => (
            <Checkbox
              key={d.district}
              label={t("workjob.prefs.district", { district: d.district, area: d.area })}
              hint={t("workjob.prefs.postal", { sectors: d.sectors.join(", ") })}
              checked={choice.districts.includes(d.district)}
              onChange={(on) => toggle(d.district, on)}
              disabled={saving}
            />
          ))}
        </Card>
      </Section>
    </Frame>
  );
}
