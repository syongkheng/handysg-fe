import { useEffect, useId, useState } from "react";
import { Animated, Easing, View, type LayoutChangeEvent } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { hiddenFromReaders } from "@/components/hiddenFromReaders";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/**
 * A soft band of light that sweeps across a card once when it opens (about 1.4s, after a short pause) and is gone. Never
 * loops, never flashes (a faint, wide band); not drawn at all with reduced motion.
 */
export function Sheen({ color }: { color: string }) {
  const reduced = useReducedMotion();
  const id = `sheen${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced || width === 0) return;
    x.setValue(0);
    const run = Animated.timing(x, { toValue: 1, duration: 1400, delay: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [reduced, width, x]);
  if (reduced) return null;
  const band = width * 0.4;
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  return (
    <View pointerEvents="none" {...hiddenFromReaders} onLayout={onLayout} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, overflow: "hidden" }}>
      {width > 0 ? (
        <Animated.View style={{ position: "absolute", top: 0, bottom: 0, width: band, left: -band, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, width + band] }) }, { skewX: "-20deg" }] }}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={color} stopOpacity={0} />
                <Stop offset="0.5" stopColor={color} stopOpacity={0.08} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${id})`} />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}
