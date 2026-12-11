import { DEV_MAP_TILE_URL, parseEnv } from "./env";

describe("parseEnv", () => {
  it("accepts an http URL in development and strips trailing slashes", () => {
    expect(parseEnv({ EXPO_PUBLIC_API_URL: " http://localhost:3000// " }, true)).toMatchObject({ apiUrl: "http://localhost:3000", isDev: true });
  });

  it("accepts https in production", () => {
    expect(parseEnv({ EXPO_PUBLIC_API_URL: "https://api.handysg.sg" }, false).apiUrl).toBe("https://api.handysg.sg");
  });

  it.each([undefined, "", "   "])("rejects a missing value (%p) and names the key", (v) => {
    expect(() => parseEnv({ EXPO_PUBLIC_API_URL: v }, true)).toThrow(/EXPO_PUBLIC_API_URL is not set/);
  });

  it("rejects something that isn't a URL without echoing it back", () => {
    expect(() => parseEnv({ EXPO_PUBLIC_API_URL: "localhost-3000" }, true)).toThrow(/must be a full URL/);
    expect(() => parseEnv({ EXPO_PUBLIC_API_URL: "localhost-3000" }, true)).not.toThrow(/localhost-3000/);
  });

  it("rejects non-http schemes", () => {
    expect(() => parseEnv({ EXPO_PUBLIC_API_URL: "ftp://example.com" }, true)).toThrow(/http:\/\/ or https:\/\//);
  });

  it("refuses plain http in production builds", () => {
    expect(() => parseEnv({ EXPO_PUBLIC_API_URL: "http://api.handysg.sg" }, false)).toThrow(/https:\/\/ in production/);
  });

  describe("the map tile URL", () => {
    const api = { EXPO_PUBLIC_API_URL: "https://api.handysg.sg" };
    it("defaults to OpenStreetMap in development and to none in a release build", () => {
      expect(parseEnv(api, true).mapTileUrl).toBe(DEV_MAP_TILE_URL);
      expect(parseEnv(api, false).mapTileUrl).toBe("");
    });
    it("takes a configured template", () => {
      const url = "https://tiles.example.sg/{z}/{x}/{y}.png";
      expect(parseEnv({ ...api, EXPO_PUBLIC_MAP_TILE_URL: ` ${url} ` }, false).mapTileUrl).toBe(url);
    });
    it.each(["not a url", "http://tiles.example.sg/{z}/{x}/{y}.png", "https://tiles.example.sg/tile.png"])("rejects %p", (v) => {
      expect(() => parseEnv({ ...api, EXPO_PUBLIC_MAP_TILE_URL: v }, true)).toThrow(/EXPO_PUBLIC_MAP_TILE_URL/);
    });
  });

  describe("support contact details", () => {
    const api = { EXPO_PUBLIC_API_URL: "https://api.handysg.sg" };

    it("are all unset by default", () => {
      expect(parseEnv(api, false).support).toEqual({ email: undefined, phone: undefined, whatsapp: undefined, hours: undefined });
    });

    it("are kept when valid, with the WhatsApp number reduced to digits", () => {
      expect(
        parseEnv({ ...api, EXPO_PUBLIC_SUPPORT_EMAIL: " help@handysg.sg ", EXPO_PUBLIC_SUPPORT_PHONE: "+65 6123 4567", EXPO_PUBLIC_SUPPORT_WHATSAPP: "+65 6123-4567", EXPO_PUBLIC_SUPPORT_HOURS: "Mon to Fri" }, false).support,
      ).toEqual({ email: "help@handysg.sg", phone: "+65 6123 4567", whatsapp: "6561234567", hours: "Mon to Fri" });
    });

    it("are left out, not fatal, when they don't look right", () => {
      expect(parseEnv({ ...api, EXPO_PUBLIC_SUPPORT_EMAIL: "nope", EXPO_PUBLIC_SUPPORT_PHONE: "abc", EXPO_PUBLIC_SUPPORT_WHATSAPP: "12" }, false).support).toEqual({ email: undefined, phone: undefined, whatsapp: undefined, hours: undefined });
    });
  });

  describe("the Google client IDs", () => {
    const api = { EXPO_PUBLIC_API_URL: "https://api.handysg.sg" };
    it("are optional", () => {
      expect(parseEnv(api, false).social).toEqual({ googleWebClientId: undefined, googleIosClientId: undefined });
    });
    it("take a well-formed ID and drop anything else", () => {
      const id = "123-abc.apps.googleusercontent.com";
      expect(parseEnv({ ...api, EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: ` ${id} `, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: "nonsense" }, false).social).toEqual({ googleWebClientId: id, googleIosClientId: undefined });
    });
  });
});
