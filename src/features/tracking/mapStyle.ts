import { env } from "@/config/env";

/** Required by OpenStreetMap's tile usage policy: shown on the map wherever it is drawn. */
export const MAP_ATTRIBUTION = "© OpenStreetMap contributors";

/** Whether there is a tile source to draw from. In a release build without EXPO_PUBLIC_MAP_TILE_URL there isn't. */
export const mapAvailable = () => env.mapTileUrl !== "";

type Scheme = "light" | "dark";

/** A MapLibre style with one raster tile layer. Dark mode dims and desaturates the tiles; nothing else is drawn by the style. */
export function buildMapStyle(scheme: Scheme, tileUrl: string = env.mapTileUrl) {
  return {
    version: 8 as const,
    sources: {
      tiles: { type: "raster" as const, tiles: [tileUrl], tileSize: 256, maxzoom: 19, attribution: MAP_ATTRIBUTION },
    },
    layers: [
      {
        id: "tiles",
        type: "raster" as const,
        source: "tiles",
        paint: scheme === "dark" ? { "raster-brightness-max": 0.55, "raster-saturation": -0.4, "raster-contrast": 0.1 } : {},
      },
    ],
  };
}

const EARTH_M = 6_371_000;

/** A GeoJSON polygon of the circle the phone says it is within. Drawn only when it is large enough to matter. */
export function accuracyCircle(lat: number, lng: number, radiusM: number, steps = 48) {
  const ring: [number, number][] = [];
  const dLat = (radiusM / EARTH_M) * (180 / Math.PI);
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    ring.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [ring] } };
}

/** Smaller than this isn't worth a circle: it would hide under the marker. */
export const LARGE_ACCURACY_M = 30;

export const MAP_ZOOM = 15;
