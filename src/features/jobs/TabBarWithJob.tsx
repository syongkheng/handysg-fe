import { BottomTabBar, type BottomTabBarProps } from "expo-router/js-tabs";
import { View } from "react-native";
import { useKeyboardShown } from "@/hooks/useKeyboardShown";
import { ActiveJobPanel } from "./ActiveJobPanel";

/**
 * The tab bar with the Active job panel sitting on top of it. The bar still adds the bottom safe
 * area itself, so only the sides are cleared here. Both go while the keyboard is up.
 */
export function TabBarWithJob(props: BottomTabBarProps) {
  const keyboard = useKeyboardShown();
  const hideOnKeyboard = props.descriptors[props.state.routes[props.state.index].key]?.options.tabBarHideOnKeyboard;
  const hidden = keyboard && hideOnKeyboard;
  return (
    <View>
      {hidden ? null : <ActiveJobPanel insets={props.insets} />}
      <BottomTabBar {...props} />
    </View>
  );
}
