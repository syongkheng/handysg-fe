import { ActivityIndicator, Pressable, View } from "react-native";
import { AppText, Icon } from "@/components";
import { useT } from "@/i18n";
import { radius, space, useTheme } from "@/theme";
import { RemotePhoto, type ShownPhoto } from "./RemotePhoto";

const PER_ROW = 3;

/**
 * Up to three square photo tiles in a row, each opening the viewer, then (with `onAdd`) a dashed
 * "Add photo" tile while there's room. `adding` shows that tile busy.
 */
export function PhotoTiles({
  photos,
  onOpen,
  onExpired,
  onAdd,
  adding = false,
  max = PER_ROW,
}: {
  photos: readonly ShownPhoto[];
  onOpen: (index: number) => void;
  onExpired?: () => void;
  onAdd?: () => void;
  adding?: boolean;
  max?: number;
}) {
  const { color } = useTheme();
  const { t } = useT();
  const add = (!!onAdd || adding) && photos.length < max;
  const empty = Math.max(0, PER_ROW - photos.length - (add ? 1 : 0));
  const tile = { aspectRatio: 1, borderRadius: radius.md, overflow: "hidden" as const };
  return (
    <View style={{ flexDirection: "row", gap: space[3] }}>
      {photos.map((p, i) => (
        <View key={p.id} style={{ flex: 1 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("photos.open", { i: i + 1, n: photos.length })}
            onPress={() => onOpen(i)}
            style={({ pressed }) => ({ ...tile, borderWidth: 1, borderColor: color.border, backgroundColor: color.surfaceMuted, opacity: pressed ? 0.7 : 1 })}
          >
            <RemotePhoto photo={p} label={t("photos.photoN", { i: i + 1 })} onExpired={onExpired} style={{ width: "100%", height: "100%" }} />
          </Pressable>
        </View>
      ))}
      {add ? (
        <View style={{ flex: 1 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={adding ? t("photos.adding") : t("photos.add")}
            accessibilityState={{ disabled: adding, busy: adding }}
            disabled={adding}
            onPress={onAdd}
            style={({ pressed }) => ({
              ...tile,
              borderWidth: 1,
              borderStyle: "dashed",
              borderColor: color.borderStrong,
              backgroundColor: pressed ? color.surfaceMuted : color.surface,
              alignItems: "center",
              justifyContent: "center",
              gap: space[1],
              padding: space[1],
            })}
          >
            {adding ? <ActivityIndicator color={color.textMuted} /> : <Icon name="plus" color={color.link} />}
            <AppText variant="xs" weight={600} tone={adding ? "textMuted" : "link"} maxFontSizeMultiplier={1.4} style={{ textAlign: "center" }}>
              {adding ? t("photos.addingDots") : t("photos.add")}
            </AppText>
          </Pressable>
        </View>
      ) : null}
      {Array.from({ length: empty }, (_, i) => (
        <View key={`empty-${i}`} style={{ flex: 1 }} />
      ))}
    </View>
  );
}
