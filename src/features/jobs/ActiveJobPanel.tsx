import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { AppText, Icon, type IconName } from "@/components";
import { TradeIconChip } from "@/features/handyman/TradeIconChip";
import { TRADES } from "@/features/home/trades";
import { useHandymanJobs } from "@/features/work/HandymanJobsProvider";
import { radius, size, space, useTheme } from "@/theme";
import { etaText, handymanName, jobWaitingFor, tradeName } from "./jobFormat";
import { useMyJobs } from "./MyJobsProvider";
import { cardPill, handymanNext, handymanPanelPill, panelLabel, pickPanel, type Panel } from "./pinnedJob";

/** What the panel says for the job it picked: words only, never an address, description, phone, customer or licence number. */
export function panelText(panel: Panel) {
  const { pick } = panel;
  const trade = tradeName(pick.job.trade);
  const label = panelLabel(pick.side, panel.both);
  if (pick.side === "CUSTOMER") {
    const { job } = pick;
    const pill = cardPill(job);
    const eta = etaText(job);
    const who = job.handyman?.available ? handymanName(job.handyman) : "Needs your attention";
    const second = eta ? `${who} · ${eta}` : who;
    const spokenEta = eta ? `, ${eta.replace(" min", " minutes").replace("Arriving", "arriving")}` : "";
    return { label, trade, pill, second, spoken: `${panel.mustAct ? "Needs you. " : ""}${label}. ${trade}. ${pill.label}${spokenEta}. ${who}.` };
  }
  const { job } = pick;
  const pill = handymanPanelPill(job);
  const second = handymanNext(job) ?? jobWaitingFor(job, "HANDYMAN") ?? "";
  return { label, trade, pill, second, spoken: `${panel.mustAct ? "Needs you. " : ""}${label}. ${trade}. ${pill.label}. ${second}.` };
}

/**
 * Design system "Active job panel": docked on top of the tab bar on every tab, so the page, the
 * panel and the tabs read in that order. Full width and flush to the bar: a tinted fill
 * (`color-now-panel`, or `color-warning-subtle` when the person must answer) under a 2px accent
 * line (`color-primary`, or `color-warning`). One button that opens the job. It shows one job at a
 * time, the most pressing across a person's two roles (as customer, or as the handyman working it),
 * and says which. Never the address, description, phone, customer or licence number. Shows
 * nothing while loading, on a first error, or with no active job, so the bar never jumps; after
 * a failed refresh it keeps what it last showed.
 */
export function ActiveJobPanel({ insets }: { insets: { left: number; right: number } }) {
  const router = useRouter();
  const { color } = useTheme();
  const mine = useMyJobs();
  const work = useHandymanJobs();
  const panel = pickPanel(mine.status === "done" ? mine.jobs : [], work.status === "done" ? work.jobs : []);
  if (!panel) return null;

  const { pick, more, mustAct } = panel;
  const { label, trade, pill, second, spoken } = panelText(panel);
  const tile = TRADES.find((t) => t.id === pick.job.trade);
  const fill = mustAct ? color.warningSubtle : color.nowPanel;
  const accent = mustAct ? color.warning : color.primary;
  const ink = mustAct ? color.warningText : color.link;
  const handyman = pick.side === "HANDYMAN";
  const labelIcon: IconName = mustAct ? "alert" : handyman ? "tool" : "activity";

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: fill,
        borderTopWidth: 2,
        borderTopColor: accent,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
      testID="pinned-job-panel"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${spoken} Opens the job.`}
        onPress={() => router.push(handyman ? { pathname: "/work/[id]", params: { id: pick.job.id } } : { pathname: "/job/[id]", params: { id: pick.job.id } })}
        style={({ pressed }) => ({
          flex: 1,
          minHeight: size.row,
          flexDirection: "row",
          alignItems: "center",
          gap: space[3],
          paddingVertical: space[3],
          paddingLeft: space[5],
          paddingRight: more > 0 ? space[2] : space[5],
          backgroundColor: pressed ? color.surfaceMuted : undefined,
        })}
        testID="pinned-job"
      >
        <TradeIconChip trade={tile} />
        <View style={{ flex: 1, gap: space[1] }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space[1] }}>
            <Icon name={labelIcon} size={size.iconXs} color={mustAct ? color.warningText : color.textMuted} />
            <AppText variant="xs" weight={600} tone={mustAct ? "warningText" : "textMuted"} numberOfLines={1}>
              {mustAct ? "Needs you" : label}
            </AppText>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[2] }}>
            <AppText weight={600} numberOfLines={1} style={{ flexShrink: 1 }}>
              {trade}
            </AppText>
            <View
              style={{
                flexShrink: 0,
                flexDirection: "row",
                alignItems: "center",
                gap: space[1],
                paddingVertical: space[1],
                paddingHorizontal: space[2],
                borderRadius: radius.full,
                backgroundColor: color.surface,
              }}
            >
              <Icon name={pill.icon} size={size.iconXs} color={ink} />
              <AppText variant="xs" weight={600} style={{ color: ink }} numberOfLines={1}>
                {pill.label}
              </AppText>
            </View>
          </View>
          <AppText variant="xs" tone="textMuted" numberOfLines={2}>
            {second}
          </AppText>
        </View>
        <Icon name="chevronRight" size={size.iconSm} color={color.textMuted} />
      </Pressable>
      {more > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${more} more active ${more === 1 ? "job" : "jobs"}. Opens ${handyman ? "your work" : "your jobs"}.`}
          onPress={() => (handyman ? router.navigate({ pathname: "/work", params: { view: "mine", at: String(Date.now()) } }) : router.navigate("/jobs"))}
          style={({ pressed }) => ({
            minHeight: size.tapTarget,
            justifyContent: "center",
            paddingHorizontal: space[3],
            marginRight: space[2],
            borderRadius: radius.full,
            backgroundColor: pressed ? color.surfaceMuted : undefined,
          })}
        >
          <AppText variant="xs" weight={600} tone="link">
            {`+${more} more`}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}
