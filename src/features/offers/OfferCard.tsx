import { View } from "react-native";
import type { CustomerOffer } from "@/api/offers";
import type { TradeId } from "@/features/home/trades";
import { AppText, Button, Card, Icon, StatusPill } from "@/components";
import { useT } from "@/i18n";
import { size, space, useTheme } from "@/theme";
import { jobsDoneText, licenceBadge, offerEta, offerQuoteLine, offerRating } from "./offerText";

/**
 * One handyman's offer: who (username, licence, name check, rating, jobs done), when they can come
 * (urgent jobs), what they quoted, and the three things the customer can do. Never a full name or
 * licence number: those come only after choosing.
 */
export function OfferCard({
  offer,
  trade,
  busy,
  disabled = busy,
  onMessage,
  onChoose,
  onDecline,
}: {
  offer: CustomerOffer;
  trade: TradeId;
  /** This offer's answer is being sent: a spinner here. */
  busy: boolean;
  /** Any offer's answer is being sent: nothing can be pressed. */
  disabled?: boolean;
  onMessage: () => void;
  onChoose: () => void;
  onDecline: () => void;
}) {
  const { color } = useTheme();
  const { t, tn } = useT();
  const { handyman: h } = offer;
  const badge = licenceBadge(h.licenceType, trade);
  const eta = offerEta(offer.etaMinutes);
  const rated = h.rating.count > 0 && h.rating.average !== null;
  const unread = offer.unreadMessages;
  const messageLabel = unread > 0 ? t("offers.messageNameUnread", { name: h.username, unread }) : t("offers.messageName", { name: h.username });
  return (
    <Card testID={`offer-${offer.id}`}>
      <View style={{ gap: space[1] }}>
        <AppText variant="md" weight={700}>
          {h.username}
        </AppText>
        {badge ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space[1] }}>
            <Icon name="shield" size={size.iconSm} color={color.success} />
            <AppText variant="xs" weight={600} tone="success" style={{ flex: 1 }}>
              {badge}
            </AppText>
          </View>
        ) : null}
        {h.nameChecked ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space[1] }}>
            <Icon name="checkCircle" size={size.iconSm} color={color.success} />
            <AppText variant="xs" weight={600} tone="success" style={{ flex: 1 }}>
              {t("offers.nameChecked")}
            </AppText>
          </View>
        ) : null}
        {offer.workedInYourDistrict === true ? (
          <View accessible accessibilityLabel={t("offers.workedInDistrict")} style={{ flexDirection: "row", alignItems: "center", gap: space[1] }}>
            <Icon name="pin" size={size.iconSm} color={color.textMuted} />
            <AppText variant="xs" tone="textMuted" style={{ flex: 1 }}>
              {t("offers.workedInDistrict")}
            </AppText>
          </View>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[1] }}>
          {rated ? <Icon name="star" filled size={size.iconXs} color={color.primary} /> : null}
          <AppText variant="xs" tone="textMuted" style={{ flexShrink: 1 }}>
            {`${offerRating(h.rating)} · ${jobsDoneText(h.jobsCompleted)}`}
          </AppText>
        </View>
      </View>
      {eta ? <AppText weight={600}>{eta}</AppText> : null}
      <AppText weight={600} tone={offer.quote ? "text" : "textMuted"}>
        {offerQuoteLine(offer.quote)}
      </AppText>
      <Button label={t("offers.choose", { name: h.username })} onPress={onChoose} disabled={disabled} loading={busy} />
      <View style={{ flexDirection: "row", gap: space[3], alignItems: "center" }}>
        <View style={{ flex: 1 }}>
          <Button
            label={messageLabel}
            accessibilityLabel={messageLabel}
            variant="secondary"
            height="compact"
            onPress={onMessage}
            disabled={disabled}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button label={t("offers.decline")} accessibilityLabel={t("offers.declineName", { name: h.username })} variant="warning" height="compact" onPress={onDecline} disabled={disabled} />
        </View>
      </View>
      {unread > 0 ? <StatusPill label={tn("jobpage.row.newMessages", unread)} tone="warning" icon="message" /> : null}
    </Card>
  );
}
