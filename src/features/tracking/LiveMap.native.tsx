import { useEffect, useRef } from "react";
import { View } from "react-native";
import { AppText } from "@/components";
import { radius, size, space, useTheme } from "@/theme";
import { accuracyCircle, buildMapStyle, LARGE_ACCURACY_M, MAP_ATTRIBUTION, MAP_ZOOM } from "./mapStyle";
import type { LiveMapProps } from "./LiveMapTypes";

// MapLibre is native code: absent in Expo Go. Then the card still shows its words, just no map.
type MapLibre = typeof import("@maplibre/maplibre-react-native");
let ML: MapLibre | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  ML = require("@maplibre/maplibre-react-native");
} catch {
  ML = null;
}

export const MAP_HEIGHT = 220;
const MARKER = size.iconLg;

/** The native map (MapLibre, raster tiles). Hidden from screen readers: the card's text says all of it. */
export function LiveMap({ lat, lng, accuracyM, stale }: LiveMapProps) {
  const { color, scheme } = useTheme();
  const camera = useRef<import("@maplibre/maplibre-react-native").CameraRef>(null);
  useEffect(() => {
    camera.current?.easeTo({ center: [lng, lat], duration: 1000 });
  }, [lat, lng]);

  if (!ML) return null;
  const fill = stale ? color.textMuted : color.primary;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: MAP_HEIGHT, borderRadius: radius.md, overflow: "hidden", borderWidth: 1, borderColor: color.border, backgroundColor: color.surfaceMuted }}
    >
      <ML.Map style={{ flex: 1 }} mapStyle={buildMapStyle(scheme)} attribution={false} logo={false} compass={false} touchRotate={false} touchPitch={false}>
        <ML.Camera ref={camera} initialViewState={{ center: [lng, lat], zoom: MAP_ZOOM }} />
        {accuracyM && accuracyM >= LARGE_ACCURACY_M ? (
          <ML.GeoJSONSource id="accuracy" data={accuracyCircle(lat, lng, accuracyM)}>
            <ML.Layer id="accuracy-fill" type="fill" paint={{ "fill-color": fill, "fill-opacity": 0.15 }} />
          </ML.GeoJSONSource>
        ) : null}
        <ML.ViewAnnotation id="handyman" lngLat={[lng, lat]}>
          <View style={{ width: MARKER, height: MARKER, borderRadius: MARKER / 2, backgroundColor: fill, borderWidth: 3, borderColor: color.surface }} />
        </ML.ViewAnnotation>
      </ML.Map>
      <View style={{ position: "absolute", right: 0, bottom: 0, paddingHorizontal: space[2], paddingVertical: space[1], backgroundColor: color.surface, borderTopLeftRadius: radius.sm }}>
        <AppText variant="xs" tone="textMuted">
          {MAP_ATTRIBUTION}
        </AppText>
      </View>
    </View>
  );
}
