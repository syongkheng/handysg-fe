import { memo, useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Platform, Pressable, ScrollView, View, type ScrollViewInstance } from "react-native";
import { TIERS, type MemberRole, type MembershipSide, type Tier } from "@/api/membership";
import { AppText, Icon, Section } from "@/components";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { benefitsFor, type Benefit } from "./membershipBenefits";
import { thresholdOf, tierLevel, tierName, TIER_COUNT, windowPhrase } from "./membershipText";
import { frameOf, TierBackdrop } from "./TierBackdrop";
import { heroOf, metalOf, TierEmblem } from "./TierEmblem";

/** A benefit read out as a sentence, with its status in words (Active, or Planned unless the line already says so). */
function spoken(b: Benefit, active: string, planned: string): string {
  const text = /[.!?。]$/.test(b.text) ? b.text : `${b.text}.`;
  const status = b.active ? active : b.planned && b.id !== "commission" ? planned : undefined;
  return status ? `${text} ${status}.` : text;
}

/** One level's slot: the track on top, the card under it. */
const STEP = 184;
const NODE = space[6] + space[1];

type State = "current" | "reached" | "next" | "locked";

function PlannedChip() {
  const { t } = useT();
  const { color } = useTheme();
  return (
    <View style={{ alignSelf: "flex-start", borderWidth: 1, borderColor: color.heroTextMuted, borderRadius: radius.full, paddingVertical: space[1], paddingHorizontal: space[3] }}>
      <AppText variant="xs" weight={600} tone="heroTextMuted">
        {t("membership.planned")}
      </AppText>
    </View>
  );
}

function ActiveChip() {
  const { t } = useT();
  const { color } = useTheme();
  return (
    <View style={{ alignSelf: "flex-start", borderWidth: 1, borderColor: color.heroText, borderRadius: radius.full, paddingVertical: space[1], paddingHorizontal: space[3] }}>
      <AppText variant="xs" weight={600} tone="heroText">
        {t("membership.active")}
      </AppText>
    </View>
  );
}

/** The line joining two nodes: lit up to the level you have reached. */
function Rail({ lit, role }: { lit: boolean; role: MemberRole }) {
  const { color } = useTheme();
  return <View style={{ flex: 1, height: 3, borderRadius: radius.full, backgroundColor: lit ? color.heroText : heroOf(color, role).track }} />;
}

function Node({ tier, state, role }: { tier: Tier; state: State; role: MemberRole }) {
  const { color } = useTheme();
  const metal = metalOf(color, tier, role);
  const hero = heroOf(color, role);
  const done = state === "reached";
  const here = state === "current";
  return (
    <View
      style={{
        width: NODE,
        height: NODE,
        borderRadius: radius.full,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 3,
        borderColor: done || here ? metal : hero.track,
        backgroundColor: done ? metal : hero.bg,
      }}
    >
      {done ? <Icon name="check" size={size.iconSm} color={hero.bg} /> : here ? <View style={{ width: space[3], height: space[3], borderRadius: radius.full, backgroundColor: metal }} /> : <Icon name="lock" size={size.iconXs} color={color.heroTextMuted} />}
    </View>
  );
}

/** One level: its place on the track and its card, in that tier's own design. The whole card is one button that selects it. */
const LevelItem = memo(function LevelItem({ side, tier, state, selected, onSelect, gap }: { side: MembershipSide; tier: Tier; state: State; selected: boolean; onSelect: (t: Tier) => void; gap?: number }) {
  const { t, tn } = useT();
  const { color } = useTheme();
  const level = tierLevel(tier);
  const here = tierLevel(side.tier);
  const need = thresholdOf(side, tier);
  const needText = need === undefined ? undefined : need === 0 ? t("membership.ladderStart") : tn("membership.ladderJobs", need);
  const stateText = { current: t("membership.rm.here"), reached: t("membership.ladderReached"), next: t("membership.ladderNext"), locked: t("membership.ladderLocked") }[state];
  const stateA11y = state === "current" ? t("membership.rm.stateCurrent") : state === "reached" ? t("membership.ladderReached") : t("membership.rm.stateLocked");
  const lines = benefitsFor(side, tier).filter((b) => b.onCard);
  const brings = lines.map((b) => spoken(b, t("membership.active"), t("membership.plannedShort"))).join(" ");
  const label = needText
    ? t("membership.rm.cardA11y", { tier: tierName(tier, side.role), level, total: TIER_COUNT, state: stateA11y, need: needText, brings })
    : t("membership.rm.cardA11yNoNeed", { tier: tierName(tier, side.role), level, total: TIER_COUNT, state: stateA11y, brings });
  return (
    <View style={{ width: STEP }}>
      <View style={{ flexDirection: "row", alignItems: "center", height: NODE }}>
        {level > 1 ? <Rail lit={level <= here} role={side.role} /> : <View style={{ flex: 1 }} />}
        <Node tier={tier} state={state} role={side.role} />
        {level < TIER_COUNT ? <Rail lit={level < here} role={side.role} /> : <View style={{ flex: 1 }} />}
        {gap !== undefined ? (
          <View testID="gap" style={{ position: "absolute", bottom: NODE + space[1], left: 0, right: 0, alignItems: "center" }}>
            <View style={{ maxWidth: STEP - space[4], paddingHorizontal: space[3], paddingVertical: space[1], borderRadius: radius.lg, borderWidth: 1, borderColor: color.heroTextMuted }}>
            <AppText variant="xs" weight={600} tone="heroText" style={{ textAlign: "center" }}>
              {tn("membership.rm.gap", gap)}
            </AppText>
            </View>
          </View>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        onPress={() => onSelect(tier)}
        style={{ marginTop: space[3], marginHorizontal: space[2], padding: 2, borderRadius: radius.lg + 2, borderWidth: 2, borderColor: selected ? color.heroText : "transparent", minHeight: size.row }}
      >
        <View style={{ borderRadius: radius.lg, overflow: "hidden", padding: space[3], gap: space[2], ...frameOf(color, tier, false, side.role) }}>
          <TierBackdrop tier={tier} role={side.role} sheen={false} glowX="25%" glowY="25%" />
          <TierEmblem tier={tier} role={side.role} size={space[10] + space[2]} locked={state === "locked" || state === "next"} />
          <View>
            <AppText weight={700} tone="heroText">
              {tierName(tier, side.role, true)}
            </AppText>
            <AppText variant="sm" tone="heroTextMuted">
              {t("membership.level", { level, total: TIER_COUNT })}
            </AppText>
          </View>
          <AppText variant="sm" weight={600} tone="heroText">
            {stateText}
          </AppText>
          {needText ? (
            <AppText variant="sm" tone="heroTextMuted">
              {needText}
            </AppText>
          ) : null}
          {lines.map((b) => (
            <View key={b.id} style={{ gap: space[1] }}>
              <AppText variant="xs" tone="heroTextMuted">
                {b.text}
              </AppText>
              {b.active || (b.planned && b.id !== "commission") ? (
                <AppText variant="xs" weight={600} tone="heroText">
                  {b.active ? t("membership.active") : t("membership.plannedShort")}
                </AppText>
              ) : null}
            </View>
          ))}
        </View>
      </Pressable>
    </View>
  );
});

function Detail({ side, tier }: { side: MembershipSide; tier: Tier }) {
  const { t } = useT();
  const { color } = useTheme();
  const lines: Benefit[] = benefitsFor(side, tier);
  return (
    <View testID="roadmap-detail" accessibilityLiveRegion="polite" style={{ backgroundColor: heroOf(color, side.role).raised, borderRadius: radius.lg, padding: space[4], gap: space[3], marginHorizontal: space[4] }}>
      <AppText weight={700} tone="heroText" accessibilityRole="header">
        {t("membership.rm.detailTitle", { tier: tierName(tier, side.role) })}
      </AppText>
      {lines.map((b) => (
        <View key={b.id} style={{ gap: space[1] }}>
          <AppText variant="sm" tone="heroText">
            {b.text}
          </AppText>
          {b.active ? <ActiveChip /> : b.planned ? <PlannedChip /> : null}
        </View>
      ))}
      <AppText variant="sm" weight={600} tone="heroTextMuted">
        {t("membership.noPayment")}
      </AppText>
    </View>
  );
}

/**
 * The roadmap (trip.com-style): five levels side by side on a track you scroll sideways, one level per swipe. Levels
 * reached are ticked and lit, "You are here" marks yours (scrolled into view at once, never animated), the next level has a
 * "+4 jobs" gap on its track and a "Next level" mark, the rest are locked. Each card is that tier's own design (name, level,
 * jobs needed, what it brings). Tapping a card shows its detail below (the next level to begin with). Content is only what is
 * true: the level itself, the job need, and a handyman's planned commission; coupons are planned and undecided. All from one
 * config (`membershipBenefits.ts`).
 */
export function Roadmap({ side }: { side: MembershipSide }) {
  const { t, tn } = useT();
  const { color } = useTheme();
  const here = tierLevel(side.tier);
  const [selected, setSelected] = useState<Tier>(side.next?.tier ?? side.tier);
  const [shownTier, setShownTier] = useState(side.tier);
  const [ready, setReady] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);
  const x = Math.max(0, (here - 1) * STEP);
  // Your level changed while this was open: the selection and the scroll follow it.
  if (shownTier !== side.tier) {
    setShownTier(side.tier);
    setSelected(side.next?.tier ?? side.tier);
  }
  useEffect(() => {
    scroller.current?.scrollTo({ x, animated: false });
  }, [x]);
  const choose = useCallback(
    (tier: Tier) => {
    setSelected(tier);
    // iOS does not read a changed region by itself: say what the detail now shows.
    if (Platform.OS === "ios") {
      const spokenLines = benefitsFor(side, tier).map((b) => spoken(b, t("membership.active"), t("membership.plannedShort")));
      AccessibilityInfo.announceForAccessibility([t("membership.rm.detailTitle", { tier: tierName(tier, side.role) }), ...spokenLines].join(" "));
    }
    },
    [side, t],
  );
  const stateOf = (tier: Tier): State => {
    const level = tierLevel(tier);
    return level === here ? "current" : level < here ? "reached" : level === here + 1 ? "next" : "locked";
  };
  return (
    <Section title={t("membership.roadmap")}>
      <View style={{ backgroundColor: heroOf(color, side.role).bg, borderRadius: radius.lg, paddingVertical: space[4], gap: space[4] }}>
        <View style={{ paddingHorizontal: space[4], gap: space[1] }}>
          {side.next ? (
            <>
              <AppText weight={600} tone="heroText">
                {tn("membership.roadmapNext", side.next.jobsNeeded, { tier: tierName(side.next.tier, side.role) })}
              </AppText>
              <AppText variant="sm" tone="heroTextMuted">
                {t("membership.countedOver", { window: windowPhrase(side.windowDays) })}
              </AppText>
            </>
          ) : (
            <AppText weight={600} tone="heroText">
              {t("membership.roadmapTop")}
            </AppText>
          )}
        </View>
        <ScrollView
          ref={scroller}
          horizontal
          accessibilityLabel={t("membership.roadmapA11y")}
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToOffsets={TIERS.map((_, i) => i * STEP)}
          style={{ opacity: ready ? 1 : 0 }}
          contentOffset={{ x, y: 0 }}
          contentContainerStyle={{ paddingHorizontal: space[4], paddingTop: space[10] }}
          // The level you are on starts in view: an instant jump, hidden until done so there is no first-frame flash. Nothing animates.
          onContentSizeChange={() => {
            scroller.current?.scrollTo({ x, animated: false });
            setReady(true);
          }}
        >
          {TIERS.map((tier) => (
            <LevelItem key={tier} side={side} tier={tier} state={stateOf(tier)} selected={selected === tier} onSelect={choose} gap={stateOf(tier) === "next" && side.next ? side.next.jobsNeeded : undefined} />
          ))}
        </ScrollView>
        <AppText variant="xs" tone="heroTextMuted" style={{ paddingHorizontal: space[4] }}>
          {t("membership.rm.tapHint")}
        </AppText>
        <Detail side={side} tier={selected} />
      </View>
    </Section>
  );
}
