import { useState } from "react";
import { Image, View, type ImageResizeMode, type ImageStyle, type StyleProp } from "react-native";
import { Button, Icon } from "@/components";
import { useT } from "@/i18n";
import { space, useTheme } from "@/theme";

/** A photo to show: one just picked (its local address) or one on a job (a short-lived link). */
export interface ShownPhoto {
  id: string;
  url: string;
}

/**
 * An image that survives short-lived links. A job's links change on every refresh, so the first one is
 * kept (no flicker, no reloading); only if it fails is the newest one tried, and if that is the same,
 * `onExpired` is asked once to fetch the job again.
 */
export function RemotePhoto({
  photo,
  onExpired,
  retryable = false,
  label,
  resizeMode = "cover",
  style,
}: {
  photo: ShownPhoto;
  onExpired?: () => void;
  /** Big enough to offer "Try again" where it failed. */
  retryable?: boolean;
  label: string;
  resizeMode?: ImageResizeMode;
  style: StyleProp<ImageStyle>;
}) {
  const { color } = useTheme();
  const { t } = useT();
  const [src, setSrc] = useState(photo.url);
  const [failed, setFailed] = useState<string>();
  const [asked, setAsked] = useState(false);
  const broken = failed === src;
  // Adjusted while rendering: a newer link replaces one that has failed, and nothing else.
  if (broken && photo.url !== src) setSrc(photo.url);

  if (broken && photo.url === src) {
    return (
      <View style={[style as object, { alignItems: "center", justifyContent: "center", gap: space[3] }]}>
        <View accessible accessibilityLabel={t("photos.loadFailed", { label })}>
          <Icon name="alert" color={color.textMuted} />
        </View>
        {retryable ? (
          <Button
            label={t("common.tryAgain")}
            variant="secondary"
            height="compact"
            onPress={() => {
              onExpired?.();
              setAsked(false);
              setFailed(undefined);
            }}
          />
        ) : null}
      </View>
    );
  }
  return (
    <Image
      key={src}
      source={{ uri: src }}
      resizeMode={resizeMode}
      accessible
      accessibilityLabel={label}
      onLoad={() => setAsked(false)}
      onError={() => {
        setFailed(src);
        if (photo.url === src && !asked) {
          setAsked(true);
          onExpired?.();
        }
      }}
      style={style}
    />
  );
}
