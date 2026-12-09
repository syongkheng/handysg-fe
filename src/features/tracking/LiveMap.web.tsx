import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import { View } from "react-native";
import { AppText } from "@/components";
import { radius, size, space, useTheme } from "@/theme";
import { accuracyCircle, buildMapStyle, LARGE_ACCURACY_M, MAP_ATTRIBUTION, MAP_ZOOM } from "./mapStyle";
import type { LiveMapProps } from "./LiveMapTypes";

export const MAP_HEIGHT = 220;

/** The browser map (maplibre-gl, the same raster tiles). Hidden from screen readers: the card's text says all of it. */
export function LiveMap({ lat, lng, accuracyM, stale }: LiveMapProps) {
  const { color, scheme } = useTheme();
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const loaded = useRef(false);
  const latest = useRef({ lat, lng, accuracyM, stale });
  latest.current = { lat, lng, accuracyM, stale };
  const fill = stale ? color.textMuted : color.primary;

  // One map per theme: the dark tiles are part of the style.
  useEffect(() => {
    if (!host.current) return;
    loaded.current = false;
    const { lat: la, lng: ln } = latest.current;
    const m = new maplibregl.Map({ container: host.current, style: buildMapStyle(scheme), center: [ln, la], zoom: MAP_ZOOM, attributionControl: false, dragRotate: false });
    map.current = m;
    const el = document.createElement("div");
    const dot = size.iconLg;
    Object.assign(el.style, { width: `${dot}px`, height: `${dot}px`, borderRadius: "50%", border: `3px solid ${color.surface}`, background: fill });
    marker.current = new maplibregl.Marker({ element: el }).setLngLat([ln, la]).addTo(m);
    m.on("load", () => {
      loaded.current = true;
      m.addSource("accuracy", { type: "geojson", data: accuracyCircle(la, ln, 1) });
      m.addLayer({ id: "accuracy-fill", type: "fill", source: "accuracy", paint: { "fill-color": fill, "fill-opacity": 0.15 } });
      sync();
    });
    return () => {
      m.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheme]);

  function sync() {
    const m = map.current;
    if (!m) return;
    const { lat: la, lng: ln, accuracyM: acc } = latest.current;
    marker.current?.setLngLat([ln, la]);
    if (marker.current) marker.current.getElement().style.background = fill;
    m.easeTo({ center: [ln, la], duration: 1000 });
    if (!loaded.current) return;
    const source = m.getSource("accuracy") as GeoJSONSource | undefined;
    const big = !!acc && acc >= LARGE_ACCURACY_M;
    source?.setData(accuracyCircle(la, ln, big ? acc : 1));
    m.setPaintProperty("accuracy-fill", "fill-color", fill);
    m.setPaintProperty("accuracy-fill", "fill-opacity", big ? 0.15 : 0);
  }
  useEffect(sync, [lat, lng, accuracyM, fill]);

  return (
    <View
      aria-hidden
      style={{ height: MAP_HEIGHT, borderRadius: radius.md, overflow: "hidden", borderWidth: 1, borderColor: color.border, backgroundColor: color.surfaceMuted }}
    >
      <div ref={host} style={{ position: "absolute", inset: 0 }} />
      <View style={{ position: "absolute", right: 0, bottom: 0, paddingHorizontal: space[2], paddingVertical: space[1], backgroundColor: color.surface, borderTopLeftRadius: radius.sm }}>
        <AppText variant="xs" tone="textMuted">
          {MAP_ATTRIBUTION}
        </AppText>
      </View>
    </View>
  );
}
