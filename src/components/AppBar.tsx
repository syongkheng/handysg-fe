import type { Href } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useGoBack } from "@/hooks/useGoBack";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useT } from "@/i18n";
import { size, space, useTheme } from "@/theme";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

export interface AppBarProps {
  title: string;
  /**
   * Breadcrumb: the page this one was opened from ("Profile"). Shown small above the title
   * and used in the back button's label ("Back to Profile").
   */
  parent?: string;
  /** "back" (chevron) for pushed pages, "close" (X) for modals, "none" for a page there is no leaving. */
  action?: "back" | "close" | "none";
  /** The page back leads to when there is no history of the person's own (opened from a link). Defaults to "/". */
  fallbackHref?: Href;
  /** Replaces the default back/close behaviour (e.g. closing a whole multi-step flow). */
  onBack?: () => void;
  /** Multi-step flows: "Step 2 of 4" on the right and a 4px progress bar under the bar. */
  step?: { current: number; total: number };
}

/**
 * The app's own top bar, used on every pushed page and modal instead of the native Stack
 * header (which shows route names like "(tabs)"). Design system "App bar": color-surface,
 * 1px bottom color-border, 44px back button, title text-xl/600.
 */
export function AppBar({ title, parent, action = "back", fallbackHref = "/", onBack, step }: AppBarProps) {
  const { t } = useT();
  const leave = useGoBack(fallbackHref);
  const insets = useSafeAreaInsets();
  const { color } = useTheme();
  const goBack = onBack ?? leave;
  const label = action === "close" ? t("common.close") : parent ? t("common.backTo", { parent }) : t("common.back");

  return (
    <View style={{ backgroundColor: color.surface }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: space[2],
          paddingTop: insets.top + space[2],
          paddingBottom: space[2],
          paddingLeft: Math.max(insets.left, space[2]),
          paddingRight: Math.max(insets.right, space[5]),
          backgroundColor: color.surface,
          borderBottomWidth: 1,
          borderBottomColor: color.border,
        }}
      >
        {action === "none" ? (
          // Keeps the title in line with the page's content, and the bar its usual height.
          <View style={{ width: space[3], height: size.tapTarget }} />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={goBack}
            hitSlop={4}
            style={({ pressed }) => ({
              width: size.tapTarget,
              height: size.tapTarget,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Icon name={action === "close" ? "close" : "chevronLeft"} size={size.iconTab} color={color.text} />
          </Pressable>
        )}
        <View style={{ flex: 1 }}>
          {parent ? (
            <AppText variant="xs" tone="textMuted" numberOfLines={1}>
              {parent}
            </AppText>
          ) : null}
          <AppText variant="xl" weight={600} accessibilityRole="header" numberOfLines={1}>
            {title}
          </AppText>
        </View>
        {step ? (
          <AppText variant="xs" tone="textMuted">
            {t("common.stepOf", { current: step.current, total: step.total })}
          </AppText>
        ) : null}
      </View>
      {step ? <StepProgress current={step.current} total={step.total} /> : null}
    </View>
  );
}

/**
 * The 4px progress bar under the App bar. Each step's page mounts its own bar, so it starts at
 * the previous step's width and grows to this one, which reads as moving forward.
 */
function StepProgress({ current, total }: { current: number; total: number }) {
  const { t } = useT();
  const { color } = useTheme();
  const [progress] = useState(() => new Animated.Value(Math.max(current - 1, 0) / total));

  const reduced = useReducedMotion();

  // Width can't use the native driver; with reduced motion it jumps.
  useEffect(() => {
    Animated.timing(progress, { toValue: current / total, duration: reduced ? 0 : 350, useNativeDriver: false }).start();
  }, [current, total, progress, reduced]);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={t("common.stepOf", { current, total })}
      accessibilityValue={{ min: 0, max: total, now: current }}
      style={{ height: space[1], backgroundColor: color.border }}
    >
      <Animated.View
        style={{
          height: space[1],
          backgroundColor: color.primary,
          width: progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
        }}
      />
    </View>
  );
}
