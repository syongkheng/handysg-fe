import { useState } from "react";
import { Pressable, View, type LayoutChangeEvent } from "react-native";
import { ApiError } from "@/api/ApiError";
import { AppText, Button, Card, Icon, Section } from "@/components";
import { DangerDialog } from "@/features/account/DangerDialog";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { t as tg, tn as tng, useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { CONFIRM_ARM_MS } from "./confirmArm";

const STARS = [1, 2, 3, 4, 5] as const;
const starCount = (n: number) => tng("panel.stars", n);

function ratingErrorMessage(e: unknown): string {
  if (e instanceof ApiError && e.code === "already_rated") return tg("panel.rate.already");
  if (e instanceof ApiError && e.code === "rating_closed") return tg("panel.rate.closed");
  return authErrorMessage(e);
}

/**
 * Rating the other side of a completed job: 1 to 5 stars, nothing preselected, then sent and
 * confirmed, as it can't be changed. Afterwards just what was given. Optional, so it never gets in the way.
 */
export function RatingSection({
  who,
  myRating,
  canRate,
  onRate,
  onLayout,
}: {
  /** "your plumber" or "the customer". */
  who: string;
  myRating: number | null | undefined;
  canRate: boolean;
  onRate: (stars: number) => Promise<void>;
  /** Where the rating form sits, so a reminder can scroll to it. Only the form has a box of its own, so nothing else adds a gap. */
  onLayout?: (e: LayoutChangeEvent) => void;
}) {
  const { color } = useTheme();
  const { t } = useT();
  const [stars, setStars] = useState<number>();
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  // Held here, so why it failed is still said once the job no longer offers rating.
  const [error, setError] = useState<string>();

  async function send() {
    setConfirming(false);
    if (!stars || sending) return;
    setSending(true);
    setError(undefined);
    try {
      await onRate(stars);
    } catch (e) {
      setError(ratingErrorMessage(e));
    } finally {
      setSending(false);
    }
  }

  const failure = error ? <Notice title={t("panel.rate.cantSend")}>{error}</Notice> : null;
  if (myRating) {
    return (
      <View accessible accessibilityLabel={t("panel.rate.gave", { who, stars: starCount(myRating) })} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space[2] }}>
        <View style={{ flexDirection: "row", gap: space[1] }}>
          {STARS.map((n) => (
            <Icon key={n} name="star" filled={n <= myRating} size={size.iconSm} color={n <= myRating ? color.primary : color.borderStrong} />
          ))}
        </View>
        <AppText variant="sm" tone="textMuted">{t("panel.rate.gaveShort", { who, stars: starCount(myRating) })}</AppText>
      </View>
    );
  }
  if (!canRate) return failure;

  return (
    <View onLayout={onLayout}>
    <Section title={t("panel.rate.title", { who })}>
      <Card>
        <AppText variant="sm" tone="textMuted">
          {t("panel.rate.optional")}
        </AppText>
        <View accessibilityRole="radiogroup" accessibilityLabel={t("panel.rate.title", { who })} style={{ flexDirection: "row", justifyContent: "space-between" }}>
          {STARS.map((n) => {
            const lit = !!stars && n <= stars;
            return (
              <Pressable
                key={n}
                accessibilityRole="radio"
                accessibilityState={{ checked: stars === n, disabled: sending }}
                aria-checked={stars === n}
                accessibilityLabel={starCount(n)}
                disabled={sending}
                onPress={() => setStars(n)}
                style={({ pressed }) => ({ flex: 1, minWidth: size.tapTarget, minHeight: size.tapTarget, alignItems: "center", justifyContent: "center", borderRadius: radius.md, backgroundColor: pressed ? color.surfaceMuted : undefined })}
              >
                <Icon name="star" filled={lit} size={size.iconLg} color={lit ? color.primary : color.textMuted} />
              </Pressable>
            );
          })}
        </View>
        {stars ? <Button label={t("panel.rate.send", { stars: starCount(stars) })} onPress={() => setConfirming(true)} loading={sending} /> : null}
      </Card>
      {failure}
      <DangerDialog
        visible={confirming}
        tone="primary"
        armDelayMs={CONFIRM_ARM_MS}
        title={stars ? t("panel.rate.confirmTitle", { who, stars: starCount(stars) }) : ""}
        message={t("panel.rate.confirmMsg")}
        confirmLabel={t("panel.rate.yesSend")}
        cancelLabel={t("panel.rate.goBack")}
        onConfirm={() => void send()}
        onCancel={() => setConfirming(false)}
      />
    </Section>
    </View>
  );
}
