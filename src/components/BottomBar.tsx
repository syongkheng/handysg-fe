import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { space, useTheme } from "@/theme";

/**
 * Design system "Bottom action bar": surface with a top border, pinned under the page. Use it as a
 * Screen's flush footer, with "bottom" left out of the Screen's edges.
 */
export function BottomBar({ children }: { children: ReactNode }) {
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        backgroundColor: color.surface,
        borderTopWidth: 1,
        borderTopColor: color.border,
        paddingHorizontal: space[5],
        paddingTop: space[3],
        paddingBottom: Math.max(insets.bottom, space[4]),
        gap: space[3],
      }}
    >
      {children}
    </View>
  );
}
