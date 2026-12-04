import { Tabs } from "expo-router";
import type { ColorValue } from "react-native";
import { useSession } from "@/auth/SessionProvider";
import { AppText } from "@/components";
import { Icon, type IconName } from "@/components/Icon";
import { useTheme } from "@/theme";

const TAB_ICON_SIZE = 22; // design-system README: 22px icons in the tab bar

function tab(title: string, icon: IconName) {
  return {
    title,
    tabBarAccessibilityLabel: title,
    tabBarIcon: ({ color }: { color: ColorValue }) => <Icon name={icon} size={TAB_ICON_SIZE} color={color} />,
    tabBarLabel: ({ focused, color }: { focused: boolean; color: ColorValue }) => (
      <AppText variant="2xs" weight={focused ? 600 : 500} style={{ color }}>
        {title}
      </AppText>
    ),
  };
}

/**
 * The four main tabs, plus Admin for admin accounts. Guests can open every tab: Jobs, Wallet and
 * Profile show a "Log in to …" prompt instead of personal data.
 *
 * Admin is only hidden from the bar, not with `href: null`: Expo Router (SDK 58) redirects away
 * from a tab hidden that way, and on a cold start everyone is a guest until the session has been
 * restored, so an admin opening /admin from a link would land on Home. The page guards itself.
 */
export default function TabsLayout() {
  const { color } = useTheme();
  const session = useSession();
  const admin = session.status === "signedIn" && session.user.type === "ADMIN";
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.primary,
        tabBarInactiveTintColor: color.textMuted,
        tabBarStyle: { backgroundColor: color.surface, borderTopColor: color.border, borderTopWidth: 1 },
      }}
    >
      <Tabs.Screen name="index" options={tab("Home", "home")} />
      <Tabs.Screen name="jobs" options={tab("Jobs", "jobs")} />
      <Tabs.Screen name="wallet" options={tab("Wallet", "wallet")} />
      <Tabs.Screen name="admin" options={{ ...tab("Admin", "shield"), tabBarItemStyle: admin ? undefined : { display: "none" } }} />
      <Tabs.Screen name="profile" options={tab("Profile", "profile")} />
    </Tabs>
  );
}
