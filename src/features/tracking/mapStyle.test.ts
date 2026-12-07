import { accuracyCircle, buildMapStyle, MAP_ATTRIBUTION } from "./mapStyle";
import { ageText } from "./ageText";

const URL = "https://tiles.example.sg/{z}/{x}/{y}.png";

describe("buildMapStyle", () => {
  it("is one raster layer of the configured tiles, with the attribution", () => {
    const style = buildMapStyle("light", URL);
    expect(style.sources.tiles).toMatchObject({ type: "raster", tiles: [URL], attribution: MAP_ATTRIBUTION });
    expect(style.layers).toHaveLength(1);
    expect(style.layers[0].paint).toEqual({});
  });
  it("dims the tiles in dark mode", () => {
    expect(buildMapStyle("dark", URL).layers[0].paint).toMatchObject({ "raster-brightness-max": expect.any(Number), "raster-saturation": expect.any(Number) });
  });
  it("credits OpenStreetMap contributors", () => {
    expect(MAP_ATTRIBUTION).toBe("© OpenStreetMap contributors");
  });
});

describe("accuracyCircle", () => {
  it("is a closed ring about the right size", () => {
    const ring = accuracyCircle(1.35, 103.8, 100).geometry.coordinates[0];
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    const dLat = Math.max(...ring.map((p) => p[1])) - 1.35;
    expect(dLat * 111_195).toBeGreaterThan(95);
    expect(dLat * 111_195).toBeLessThan(105);
  });
});

describe("ageText", () => {
  it.each([
    [0, "just now"],
    [1, "just now"],
    [3, "3 seconds ago"],
    [59, "59 seconds ago"],
    [60, "1 minute ago"],
    [200, "3 minutes ago"],
  ])("%s seconds", (s, text) => expect(ageText(s)).toBe(text));
});
