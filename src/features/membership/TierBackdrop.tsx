import { memo, useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, G, Line, LinearGradient, Polygon, RadialGradient, Rect, Stop } from "react-native-svg";
import type { MemberRole, Tier } from "@/api/membership";
import { hiddenFromReaders } from "@/components/hiddenFromReaders";
import { radius, useTheme, type ThemeColors } from "@/theme";
import { Sheen } from "./Sheen";
import { heroOf, metalOf } from "./TierEmblem";

/** The tier's two backdrop colours (a navy pair when `locked`). All tokens; the same in both themes. */
export function surfaceOf(color: ThemeColors, tier: Tier, role: MemberRole = "CUSTOMER"): [string, string] {
  if (role === "HANDYMAN") {
    return {
      BRONZE: [color.tierHJuniorSurface, color.tierHJuniorSurfaceRaised],
      SILVER: [color.tierHSeniorSurface, color.tierHSeniorSurfaceRaised],
      GOLD: [color.tierHPrincipalSurface, color.tierHPrincipalSurfaceRaised],
      PLATINUM: [color.tierHMasterSurface, color.tierHMasterSurfaceRaised],
      BLACK_PLUS: [color.tierHDistinguishedSurface, color.tierHDistinguishedSurfaceRaised],
    }[tier] as [string, string];
  }
  return {
    BRONZE: [color.tierBronzeSurface, color.tierBronzeSurfaceRaised],
    SILVER: [color.tierSilverSurface, color.tierSilverSurfaceRaised],
    GOLD: [color.tierGoldSurface, color.tierGoldSurfaceRaised],
    PLATINUM: [color.tierPlatinumSurface, color.tierPlatinumSurfaceRaised],
    BLACK_PLUS: [color.tierBlackPlusSurface, color.tierBlackPlusSurfaceRaised],
  }[tier] as [string, string];
}

/** The outer edge of a card, escalating with the tier: none, hairline, hairline, double and double (inner line in the backdrop). */
export function frameOf(color: ThemeColors, tier: Tier, locked = false, role: MemberRole = "CUSTOMER"): { borderWidth: number; borderColor: string } {
  if (locked) return { borderWidth: 1, borderColor: heroOf(color, role).track };
  const w = (role === "HANDYMAN" ? { BRONZE: 1, SILVER: 1, GOLD: 1, PLATINUM: 2, BLACK_PLUS: 2 } : { BRONZE: 1, SILVER: 1, GOLD: 2, PLATINUM: 2, BLACK_PLUS: 1 })[tier];
  return { borderWidth: w, borderColor: metalOf(color, tier, role) };
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Each tier's pattern, drawn in a 200 x 120 box that is cropped, never stretched. Faint lines only (6% at most), so text stays legible. */
function Pattern({ tier, stroke, role }: { tier: Tier; stroke: string; role: MemberRole }) {
  if (role === "HANDYMAN") return <Blueprint tier={tier} stroke={stroke} />;
  switch (tier) {
    case "BRONZE":
      return (
        <G stroke={stroke} strokeWidth={1} strokeDasharray="3 5" opacity={0.07}>
          {range(10).map((i) => (
            <Line key={i} x1={0} x2={200} y1={6 + i * 12} y2={6 + i * 12} />
          ))}
        </G>
      );
    case "SILVER":
      return (
        <G stroke={stroke} strokeWidth={0.8} opacity={0.08}>
          {range(48).map((i) => (
            <Line key={i} x1={i * 6 - 100} y1={120} x2={i * 6 + 20} y2={0} />
          ))}
        </G>
      );
    case "GOLD":
      return (
        <G stroke={stroke} strokeWidth={1.2} opacity={0.08}>
          {range(28).map((i) => {
            const a = (Math.PI * 2 * i) / 28;
            return <Line key={i} x1={100} y1={44} x2={100 + 260 * Math.cos(a)} y2={44 + 260 * Math.sin(a)} />;
          })}
        </G>
      );
    case "PLATINUM":
      return (
        <G fill={stroke}>
          <Polygon points="0,0 70,0 0,60" opacity={0.05} />
          <Polygon points="70,0 140,0 100,50 30,40" opacity={0.03} />
          <Polygon points="140,0 200,0 200,70 120,60" opacity={0.06} />
          <Polygon points="0,60 30,40 100,50 60,120 0,120" opacity={0.04} />
          <Polygon points="100,50 120,60 200,70 200,120 60,120" opacity={0.025} />
          <Polygon points="100,50 140,0 120,60" opacity={0.07} />
        </G>
      );
    default:
      return (
        <G stroke={stroke} strokeWidth={0.6} opacity={0.07}>
          {range(70).map((i) => (
            <Line key={i} x1={i * 3 - 60} y1={120} x2={i * 3 + 60} y2={0} />
          ))}
        </G>
      );
  }
}

/** The handyman backdrop: a faint blueprint grid (finer as the level rises) and, from Principal up, a dashed gear ring behind the emblem. 7% at most, so text stays legible. */
function Blueprint({ tier, stroke }: { tier: Tier; stroke: string }) {
  const step = { BRONZE: 24, SILVER: 20, GOLD: 20, PLATINUM: 16, BLACK_PLUS: 12 }[tier];
  const gear = tier === "GOLD" || tier === "PLATINUM" || tier === "BLACK_PLUS";
  return (
    <G stroke={stroke} strokeWidth={0.6} opacity={0.07}>
      {range(Math.ceil(200 / step) + 1).map((i) => (
        <Line key={`v${i}`} x1={i * step} x2={i * step} y1={0} y2={120} />
      ))}
      {range(Math.ceil(120 / step) + 1).map((i) => (
        <Line key={`h${i}`} x1={0} x2={200} y1={i * step} y2={i * step} />
      ))}
      {gear ? <Circle cx={100} cy={52} r={44} fill="none" strokeWidth={5} strokeDasharray="5 4" /> : null}
    </G>
  );
}

/**
 * A tier's card backdrop, built from SVG layers (memoized): a gradient in the tier's own surface tokens, a soft glow of its
 * metal behind the emblem, a pattern that grows richer with the tier (Bronze stitched, Silver brushed, Gold rays, Platinum
 * facets, Black+ foil), an inner line at the top tiers, and for Gold, Platinum and Black+ one sheen sweep per open (none
 * with reduced motion). `locked` is the quiet version for a level not reached yet: navy, no glow, pattern at half. Pair it
 * with `frameOf` on the container (`overflow: hidden`, `radius-lg`).
 */
export const TierBackdrop = memo(function TierBackdrop({
  tier,
  glowX = "50%",
  glowY = "40%",
  glow = 0.12,
  locked = false,
  sheen = true,
  role = "CUSTOMER",
}: {
  tier: Tier;
  glowX?: string;
  glowY?: string;
  glow?: number;
  locked?: boolean;
  sheen?: boolean;
  role?: MemberRole;
}) {
  const { color } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const metal = metalOf(color, tier, role);
  const hero = heroOf(color, role);
  const [a, b] = locked ? [hero.bg, hero.raised] : surfaceOf(color, tier, role);
  const inner = !locked && (role === "HANDYMAN" ? tier === "PLATINUM" || tier === "BLACK_PLUS" : tier === "PLATINUM" || tier === "BLACK_PLUS" || tier === "GOLD");
  return (
    <View pointerEvents="none" {...hiddenFromReaders} style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={`bg${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={a} />
            <Stop offset="1" stopColor={b} />
          </LinearGradient>
          <RadialGradient id={`glow${id}`} cx={glowX} cy={glowY} rx="45%" ry="60%">
            <Stop offset="0" stopColor={metal} stopOpacity={glow} />
            <Stop offset="1" stopColor={metal} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="200" height="120" fill={`url(#bg${id})`} />
        <G opacity={locked ? 0.5 : 1}>
          <Pattern tier={tier} stroke={metal} role={role} />
        </G>
        {locked ? null : <Rect width="200" height="120" fill={`url(#glow${id})`} />}
      </Svg>
      {role !== "HANDYMAN" && tier === "BRONZE" && !locked ? (
        <View style={{ position: "absolute", top: 6, left: 6, right: 6, bottom: 6, borderWidth: 1, borderStyle: "dashed", borderColor: metal, borderRadius: radius.lg - 6, opacity: 0.35 }} />
      ) : null}
      {inner ? (
        <View style={{ position: "absolute", top: 5, left: 5, right: 5, bottom: 5, borderWidth: 1, borderColor: metal, borderRadius: radius.lg - 5, opacity: tier === "BLACK_PLUS" ? 0.55 : 0.35 }} />
      ) : null}
      {sheen && !locked && (role === "HANDYMAN" ? tier === "BLACK_PLUS" : tier !== "BRONZE" && tier !== "SILVER") ? <Sheen color={role === "HANDYMAN" || tier === "BLACK_PLUS" ? metal : color.heroText} /> : null}
    </View>
  );
});
