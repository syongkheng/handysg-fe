import { memo } from "react";
import { View } from "react-native";
import Svg, { Circle, G, Line, Path, Polygon, Rect } from "react-native-svg";
import type { MemberRole, Tier } from "@/api/membership";
import { hiddenFromReaders } from "@/components/hiddenFromReaders";
import { useTheme, type ThemeColors } from "@/theme";

/** Eight-point star for Black+: outer and inner points alternate around the centre of a 100 x 100 box. */
const STAR = Array.from({ length: 16 }, (_, i) => {
  const r = i % 2 === 0 ? 46 : 31;
  const a = (Math.PI * i) / 8 - Math.PI / 2;
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
}).join(" ");

/** Pointy-top hexagon (a nut) around the centre of the 100 x 100 box. */
const hex = (r: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI * (60 * i - 90)) / 180;
    return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
const HEX = hex(30);
const HEX_FOIL = hex(35);

/** A level's accent colour (decorative only). A handyman's levels have their own workshop family; a customer's are metals. */
export const metalOf = (color: ThemeColors, tier: Tier, role: MemberRole = "CUSTOMER"): string =>
  role === "HANDYMAN"
    ? { BRONZE: color.tierHJunior, SILVER: color.tierHSenior, GOLD: color.tierHPrincipal, PLATINUM: color.tierHMaster, BLACK_PLUS: color.tierHDistinguished }[tier]
    : { BRONZE: color.tierBronze, SILVER: color.tierSilver, GOLD: color.tierGold, PLATINUM: color.tierPlatinum, BLACK_PLUS: color.tierBlackPlus }[tier];

/** The navy (customer) or slate (handyman) hero colours: panel, raised tile and empty track. */
export const heroOf = (color: ThemeColors, role: MemberRole = "CUSTOMER") =>
  role === "HANDYMAN" ? { bg: color.heroHBg, raised: color.heroHBgRaised, track: color.heroHTrack } : { bg: color.heroBg, raised: color.heroBgRaised, track: color.heroTrack };

/** The five handyman emblems, one per level, each adding a shape: nut, spanner, ring, laurel, laurel with stars and a foil edge. */
export const HANDYMAN_EMBLEM_SHAPES: Record<Tier, string> = { BRONZE: "nut", SILVER: "nut-spanner", GOLD: "nut-spanner-ring", PLATINUM: "nut-spanner-laurel", BLACK_PLUS: "nut-spanner-laurel-stars-foil" };

/**
 * The tier's emblem, one distinct shape per tier so it never depends on colour: Bronze a round medal, Silver a shield,
 * Gold a crown, Platinum a gem, Black+ a star burst. Decorative (hidden from screen readers): the name and "Level 3 of 5"
 * next to it carry the meaning. `locked` draws it in the hero track colour, dim, for a level not reached yet.
 */
export const TierEmblem = memo(function TierEmblem({ tier, size, locked = false, role = "CUSTOMER" }: { tier: Tier; size: number; locked?: boolean; role?: MemberRole }) {
  const { color } = useTheme();
  const metal = metalOf(color, tier, role);
  const hero = heroOf(color, role);
  const fill = locked ? hero.track : metal;
  const ink = hero.bg;
  const line = { stroke: ink, strokeWidth: 4, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
  return (
    <View {...hiddenFromReaders}>
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {role === "HANDYMAN" ? <HandymanEmblem tier={tier} fill={fill} ink={ink} line={line} locked={locked} /> : null}
      {role !== "HANDYMAN" && tier === "BRONZE" ? (
        <>
          <Circle cx="50" cy="50" r="44" fill={fill} />
          <Circle cx="50" cy="50" r="30" {...line} />
          <Circle cx="50" cy="50" r="8" fill={ink} />
        </>
      ) : null}
      {role !== "HANDYMAN" && tier === "SILVER" ? (
        <>
          <Path d="M50 6 L86 19 V47 C86 70 70 85 50 94 C30 85 14 70 14 47 V19 Z" fill={fill} />
          <Path d="M32 50 L50 36 L68 50 M32 66 L50 52 L68 66" {...line} />
        </>
      ) : null}
      {role !== "HANDYMAN" && tier === "GOLD" ? (
        <>
          <Path d="M10 80 L6 30 L30 50 L50 16 L70 50 L94 30 L90 80 Z" fill={fill} />
          <Rect x="10" y="84" width="80" height="9" rx="3" fill={fill} />
          <Circle cx="50" cy="62" r="6" fill={ink} />
        </>
      ) : null}
      {role !== "HANDYMAN" && tier === "PLATINUM" ? (
        <>
          <Path d="M26 12 H74 L95 38 L50 92 L5 38 Z" fill={fill} />
          <Path d="M5 38 H95 M26 12 L38 38 L50 92 L62 38 L74 12 M38 38 L50 12 L62 38" {...line} strokeWidth={3} />
        </>
      ) : null}
      {role !== "HANDYMAN" && tier === "BLACK_PLUS" ? (
        <>
          <Polygon points={STAR} fill={fill} />
          <Path d="M50 30 L66 50 L50 70 L34 50 Z" fill={ink} />
          <Path d="M50 40 V60 M40 50 H60" stroke={fill} strokeWidth={4} strokeLinecap="round" />
        </>
      ) : null}
    </Svg>
    </View>
  );
});

const STARS = [
  { x: 30, y: 14 },
  { x: 50, y: 8 },
  { x: 70, y: 14 },
];

/**
 * The handyman family (workshop, not metal): every level is a hex nut; Senior adds a spanner, Principal a ring around it,
 * Master laurel branches instead, and Distinguished laurel, three stars and a foil edge. Each level differs by shape, so the
 * five read apart without colour, and locked ones are drawn flat in the track colour.
 */
function HandymanEmblem({ tier, fill, ink, line, locked }: { tier: Tier; fill: string; ink: string; line: Record<string, unknown>; locked: boolean }) {
  const shape = HANDYMAN_EMBLEM_SHAPES[tier];
  const has = (part: string) => shape.includes(part);
  const strokeOnly = { stroke: fill, strokeWidth: 4, strokeLinecap: "round", fill: "none" } as const;
  return (
    <G>
      {has("ring") ? <Circle cx="50" cy="50" r="43" {...strokeOnly} /> : null}
      {has("laurel") ? (
        <>
          <Path d="M20 80 C6 64 6 36 20 20" {...strokeOnly} />
          <Path d="M80 80 C94 64 94 36 80 20" {...strokeOnly} />
        </>
      ) : null}
      {has("foil") && !locked ? <Polygon points={HEX_FOIL} fill="none" stroke={fill} strokeWidth={2} strokeLinejoin="round" /> : null}
      <Polygon points={HEX} fill={fill} />
      {has("stars")
        ? STARS.map((p) => (
            <Circle key={p.x} cx={p.x} cy={p.y} r="4.5" fill={fill} />
          ))
        : null}
      {has("spanner") ? (
        <>
          <Line x1="37" y1="63" x2="60" y2="40" {...line} strokeWidth={7} />
          <Circle cx="64" cy="36" r="8" {...line} strokeWidth={5} />
          <Polygon points="64,36 76,28 72,40" fill={fill} />
        </>
      ) : (
        <Circle cx="50" cy="50" r="11" fill={ink} />
      )}
    </G>
  );
}
