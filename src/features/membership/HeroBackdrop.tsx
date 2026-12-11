import { memo, useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { hiddenFromReaders } from "@/components/hiddenFromReaders";
import { useTheme } from "@/theme";

/**
 * The hero's layered backdrop: a navy gradient with a soft glow of the tier's metal behind the emblem. Drawn with SVG
 * gradients (no image, no dependency), the same in light and dark, and still: the glow never moves.
 */
export const HeroBackdrop = memo(function HeroBackdrop({ accent, glowY = "40%", glowX = "50%", glow = 0.4 }: { accent: string; glow?: number; glowY?: string; glowX?: string }) {
  const { color } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <View pointerEvents="none" {...hiddenFromReaders} style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`bg${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={color.heroBg} />
            <Stop offset="1" stopColor={color.heroBgRaised} />
          </LinearGradient>
          <RadialGradient id={`glow${id}`} cx={glowX} cy={glowY} rx="60%" ry="60%">
            <Stop offset="0" stopColor={accent} stopOpacity={glow} />
            <Stop offset="1" stopColor={accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#bg${id})`} />
        <Rect width="100%" height="100%" fill={`url(#glow${id})`} />
      </Svg>
    </View>
  );
});
