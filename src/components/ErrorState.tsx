import { View } from "react-native";
import { radius, size, space, useTheme } from "@/theme";
import { useT } from "@/i18n";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { Icon } from "./Icon";

/**
 * Design system "Error state": for a list or page that could not load. The Empty state's look with the
 * danger tint: a 44px alert chip, a short title, the plain sentence from the server (or ours), and a
 * "Try again" button. Use it where a whole block failed; keep `Notice` for a problem inside a form.
 */
export function ErrorState({ title, children, onRetry }: { title: string; /** Why, in one plain sentence. */ children?: string; onRetry?: () => void }) {
  const { color } = useTheme();
  const { t } = useT();
  return (
    <View style={{ gap: space[4], paddingVertical: space[2] }}>
      <View style={{ gap: space[3] }}>
        <View
          style={{
            width: size.tapTarget,
            height: size.tapTarget,
            borderRadius: radius.md,
            backgroundColor: color.dangerSubtle,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="alert" size={size.iconLg} color={color.danger} />
        </View>
        <View style={{ gap: space[1] }}>
          <AppText variant="xl" weight={600} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {title}
          </AppText>
          {children ? <AppText tone="textMuted">{children}</AppText> : null}
        </View>
      </View>
      {onRetry ? <Button label={t("common.tryAgain")} variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}
