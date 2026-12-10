import type { Href } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { AppBar, AppText, Card, Icon, Screen } from "@/components";
import { support } from "@/config/support";
import { CollapsibleSection } from "@/features/jobs/CollapsibleSection";
import { size, space, useTheme } from "@/theme";
import { useT } from "@/i18n";
import { BEFORE_ARRIVES, FAQ, IF_WRONG } from "./content";
import { supportChannels, type SupportChannel } from "./supportChannels";

function Group({ title, items }: { title: string; items: readonly { title: string; body: string }[] }) {
  return (
    <View style={{ gap: space[3] }}>
      <AppText variant="lg" weight={600} accessibilityRole="header">
        {title}
      </AppText>
      <Card style={{ gap: space[5] }}>
        {items.map((item) => (
          <View key={item.title} style={{ gap: space[1] }}>
            <AppText variant="md" weight={600}>
              {item.title}
            </AppText>
            <AppText variant="md">{item.body}</AppText>
          </View>
        ))}
      </Card>
    </View>
  );
}

function ChannelRow({ channel }: { channel: SupportChannel }) {
  const { color } = useTheme();
  const { t } = useT();
  const [failed, setFailed] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${channel.label}, ${channel.detail}`}
        onPress={() => {
          setFailed(false);
          Linking.openURL(channel.href).catch(() => setFailed(true));
        }}
        style={({ pressed }) => ({ minHeight: size.row, flexDirection: "row", alignItems: "center", gap: space[3], backgroundColor: pressed ? color.surfaceMuted : undefined })}
      >
        <Icon name={channel.icon} color={color.link} />
        <View style={{ flex: 1 }}>
          <AppText variant="md" weight={600} tone="link">
            {channel.label}
          </AppText>
          <AppText tone="textMuted">{channel.detail}</AppText>
        </View>
      </Pressable>
      {failed ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {t("help.cantOpen")}
        </AppText>
      ) : null}
    </View>
  );
}

/** Help and safety: what to check, what to do if something goes wrong, how to reach HandySG, and common questions. */
export function HelpPage({ parent, fallbackHref }: { parent: string; fallbackHref: Href }) {
  const { t } = useT();
  const [open, setOpen] = useState<string>();
  const channels = supportChannels(support);
  return (
    <Screen header={<AppBar title={t("help.title")} parent={parent} fallbackHref={fallbackHref} />} gap={space[6]}>
      <Group title={t("help.before")} items={BEFORE_ARRIVES} />
      <Group title={t("help.ifWrong")} items={IF_WRONG} />
      <View style={{ gap: space[3] }}>
        <AppText variant="lg" weight={600} accessibilityRole="header">
          {t("help.contact")}
        </AppText>
        <Card>
          {channels.length > 0 ? (
            <>
              {channels.map((c) => (
                <ChannelRow key={c.key} channel={c} />
              ))}
              {support.hours ? <AppText tone="textMuted">{support.hours}</AppText> : null}
            </>
          ) : (
            <AppText variant="md">{t("help.noChannel")}</AppText>
          )}
        </Card>
      </View>
      <View style={{ gap: space[3] }}>
        <AppText variant="lg" weight={600} accessibilityRole="header">
          {t("help.faq")}
        </AppText>
        <Card style={{ gap: space[2] }}>
          {FAQ.map((q) => (
            <CollapsibleSection key={q.title} title={q.title} expanded={open === q.title} onToggle={() => setOpen(open === q.title ? undefined : q.title)}>
              <AppText variant="md">{q.body}</AppText>
            </CollapsibleSection>
          ))}
        </Card>
      </View>
    </Screen>
  );
}
