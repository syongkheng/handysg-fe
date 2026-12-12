import { memo } from "react";
import { View } from "react-native";
import Svg, { Circle, Path, Polygon, Rect } from "react-native-svg";
import type { Tier } from "@/api/membership";
import { hiddenFromReaders } from "@/components/hiddenFromReaders";
import { useTheme, type ThemeColors } from "@/theme";

/** Eight-point star for Black+: outer and inner points alternate around the centre of a 100 x 100 box. */
const STAR = Array.from({ length: 16 }, (_, i) => {
  const r = i % 2 === 0 ? 46 : 31;
  const a = (Math.PI * i) / 8 - Math.PI / 2;
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
}).join(" ");

/** A tier's metal colour (decorative only). */
export const metalOf = (color: ThemeColors, tier: Tier): string =>
  ({ BRONZE: color.tierBronze, SILVER: color.tierSilver, GOLD: color.tierGold, PLATINUM: color.tierPlatinum, BLACK_PLUS: color.tierBlackPlus })[tier];

/**
 * The tier's emblem, one distinct shape per tier so it never depends on colour: Bronze a round medal, Silver a shield,
 * Gold a crown, Platinum a gem, Black+ a star burst. Decorative (hidden from screen readers): the name and "Level 3 of 5"
 * next to it carry the meaning. `locked` draws it in the hero track colour, dim, for a level not reached yet.
 */
export const TierEmblem = memo(function TierEmblem({ tier, size, locked = false }: { tier: Tier; size: number; locked?: boolean }) {
  const { color } = useTheme();
  const metal = metalOf(color, tier);
  const fill = locked ? color.heroTrack : metal;
  const ink = color.heroBg;
  const line = { stroke: ink, strokeWidth: 4, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
  return (
    <View {...hiddenFromReaders}>
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {tier === "BRONZE" ? (
        <>
          <Circle cx="50" cy="50" r="44" fill={fill} />
          <Circle cx="50" cy="50" r="30" {...line} />
          <Circle cx="50" cy="50" r="8" fill={ink} />
        </>
      ) : null}
      {tier === "SILVER" ? (
        <>
          <Path d="M50 6 L86 19 V47 C86 70 70 85 50 94 C30 85 14 70 14 47 V19 Z" fill={fill} />
          <Path d="M32 50 L50 36 L68 50 M32 66 L50 52 L68 66" {...line} />
        </>
      ) : null}
      {tier === "GOLD" ? (
        <>
          <Path d="M10 80 L6 30 L30 50 L50 16 L70 50 L94 30 L90 80 Z" fill={fill} />
          <Rect x="10" y="84" width="80" height="9" rx="3" fill={fill} />
          <Circle cx="50" cy="62" r="6" fill={ink} />
        </>
      ) : null}
      {tier === "PLATINUM" ? (
        <>
          <Path d="M26 12 H74 L95 38 L50 92 L5 38 Z" fill={fill} />
          <Path d="M5 38 H95 M26 12 L38 38 L50 92 L62 38 L74 12 M38 38 L50 12 L62 38" {...line} strokeWidth={3} />
        </>
      ) : null}
      {tier === "BLACK_PLUS" ? (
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
