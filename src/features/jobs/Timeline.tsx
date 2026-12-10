import { View } from "react-native";
import { AppText } from "@/components";
import { radius, space, useTheme } from "@/theme";
import { useT } from "@/i18n";
import { jobSteps } from "./jobFormat";

/**
 * Design system "Job timeline": a vertical line of 12px dots. Steps already done and the current
 * step are green (the current one in weight 600); the next step, the one the job is waiting on, is
 * amber with a line saying what it's waiting for; later steps are grey rings. Every state also has
 * words, so colour is never the only signal.
 */
export function Timeline({ current, waitingFor }: { current: number; waitingFor?: string }) {
  const { color } = useTheme();
  const { t } = useT();
  const steps = jobSteps();
  const dot = space[3]; // 12px
  return (
    <View accessibilityLabel={t("jobpage.timeline.progress", { step: steps[current], current: current + 1, total: steps.length })}>
      {steps.map((step, i) => {
        const done = i <= current;
        const next = i === current + 1;
        const last = i === steps.length - 1;
        const dotColor = done ? color.success : next ? color.warning : "transparent";
        return (
          <View key={step} style={{ flexDirection: "row", gap: space[3] }}>
            {/* The dot, and the line down to the next one (green once the next step is reached). */}
            <View style={{ alignItems: "center", width: dot }}>
              <View
                style={{
                  marginTop: space[1] + 2,
                  width: dot,
                  height: dot,
                  borderRadius: radius.full,
                  backgroundColor: dotColor,
                  borderWidth: done || next ? 0 : 2,
                  borderColor: color.borderStrong,
                }}
              />
              {!last ? <View style={{ flex: 1, width: 2, marginVertical: space[1], backgroundColor: i < current ? color.success : color.border }} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : space[4], gap: space[1] }}>
              <AppText weight={i === current ? 600 : 400} tone={done ? "text" : next ? "warningText" : "textMuted"}>
                {i === current ? t("jobpage.timeline.current", { step }) : step}
              </AppText>
              {next && waitingFor ? (
                <AppText variant="xs" tone="warningText">
                  {waitingFor}
                </AppText>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
