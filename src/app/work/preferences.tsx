import { useEffect, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { preferencesApi, type HandymanPreferences } from "@/api/preferences";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, BottomBar, Button, Card, Checkbox, Screen, Section, TextLink } from "@/components";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { DISTRICTS_MEANING, standbyMeaning } from "@/features/work/preferencesText";
import { useRecheckAccess } from "@/features/work/useRecheckAccess";
import { WorkGate } from "@/features/work/WorkGate";
import { space } from "@/theme";

function Frame({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <Screen header={<AppBar title="Standby and areas" parent="Work" fallbackHref="/work" />} gap={space[6]} edges={footer ? ["left", "right"] : undefined} footer={footer} footerFlush>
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
          <Notice title="Couldn’t load your standby and areas">{authErrorMessage(failure)}</Notice>
          <Button
            label="Try again"
            variant="secondary"
            onPress={() => {
              setFailure(undefined);
              setAttempt((n) => n + 1);
            }}
          />
        </>
      ) : (
        <AppText tone="textMuted">Loading…</AppText>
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
          {saveError ? <Notice title="Couldn’t save">{saveError}</Notice> : null}
          {justSaved ? <Notice tone="success">Saved.</Notice> : null}
          {dirty ? (
            <AppText variant="xs" tone="textMuted" accessibilityLiveRegion="polite">
              Not saved yet.
            </AppText>
          ) : null}
          <Button label="Save" onPress={() => void save()} disabled={!dirty} loading={saving} />
        </BottomBar>
      }
    >
      <Section title="Standby">
        <Card>
          <Checkbox label="Email me about urgent jobs" checked={choice.onStandby} onChange={(onStandby) => change({ onStandby })} disabled={saving} />
          {standbyMeaning(saved.alertEmailMinutes).map((line) => (
            <AppText key={line} variant="sm" tone="textMuted">
              {line}
            </AppText>
          ))}
        </Card>
      </Section>
      <Section title="Preferred districts">
        <AppText variant="sm" tone="textMuted">
          {DISTRICTS_MEANING}
        </AppText>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: space[3] }}>
          <AppText weight={600}>{count === 0 ? "None chosen: all districts count" : `${count} chosen`}</AppText>
          {count > 0 ? <TextLink label="Clear all" onPress={() => change({ districts: [] })} disabled={saving} /> : null}
        </View>
        <Card style={{ gap: space[2] }}>
          {saved.allDistricts.map((d) => (
            <View key={d.district}>
              <Checkbox label={`District ${d.district} · ${d.area}`} checked={choice.districts.includes(d.district)} onChange={(on) => toggle(d.district, on)} disabled={saving} />
              {/* Lined up with the label, past the box. */}
              <AppText variant="xs" tone="textMuted" style={{ paddingLeft: space[8] + space[1] }}>
                {`Postal codes starting ${d.sectors.join(", ")}`}
              </AppText>
            </View>
          ))}
        </Card>
      </Section>
    </Frame>
  );
}
