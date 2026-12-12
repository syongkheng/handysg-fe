import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { hiddenFromReaders } from "@/components/hiddenFromReaders";
import { useTheme } from "@/theme";

/**
 * A circular progress ring with `children` (the emblem) in the middle. `fraction` is 0 to 1. The ring is a `progressbar`
 * whose value text is the full sentence ("3 of 5 completed jobs to Gold…"), so nothing depends on seeing the arc.
 */
export function ProgressRing({
  size,
  stroke,
  fraction,
  accent,
  track,
  percent,
  label,
  valueText,
  children,
}: {
  size: number;
  stroke: number;
  fraction: number;
  accent: string;
  /** The empty track colour (the handyman family has its own). */
  track?: string;
  /** The real percent for assistive tech (not the animated one). */
  percent: number;
  label: string;
  valueText: string;
  children?: ReactNode;
}) {
  const { color } = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fraction));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent, text: valueText }}
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
    >
      <View {...hiddenFromReaders} style={{ position: "absolute" }}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={color.heroTrack} strokeWidth={stroke} fill="none" />
          {f > 0 ? (
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={accent}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${c * f} ${c}`}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          ) : null}
        </Svg>
      </View>
      <View {...hiddenFromReaders}>{children}</View>
    </View>
  );
}
