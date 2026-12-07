import { Platform, type ViewProps } from "react-native";

/**
 * Hides decoration (an icon, a drawn digit box) from screen readers. The web gets aria-hidden: the
 * native props reach the DOM there, and React complains about them in the console.
 */
export const hiddenFromReaders: ViewProps = Platform.OS === "web" ? { "aria-hidden": true } : { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" };
