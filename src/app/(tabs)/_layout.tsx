import { Tabs } from "expo-router/js-tabs";
import type { ColorValue } from "react-native";
import { useSession } from "@/auth/SessionProvider";
import { AppText } from "@/components";
import { Icon, type IconName } from "@/components/Icon";
import type { HandymanAccess } from "@/features/handyman/access";
import { useHandymanAccess } from "@/features/handyman/useIsApprovedHandyman";
import { MyJobsProvider, useMyJobs } from "@/features/jobs/MyJobsProvider";
import { badgeText, jobsNeedingYou } from "@/features/jobs/needsYou";
import { TabBarWithJob } from "@/features/jobs/TabBarWithJob";
import { HandymanJobsProvider } from "@/features/work/HandymanJobsProvider";
import { useAvailableCount } from "@/features/work/useAvailableCount";
import { useT } from "@/i18n";
import { size, useTheme } from "@/theme";

function tab(title: string, icon: IconName) {
  return {
    title,
    tabBarAccessibilityLabel: title,
    tabBarIcon: ({ color }: { color: ColorValue }) => <Icon name={icon} size={size.iconTab} color={color} />,
    tabBarLabel: ({ focused, color }: { focused: boolean; color: ColorValue }) => (
      <AppText variant="2xs" weight={focused ? 600 : 500} style={{ color }}>
        {title}
      </AppText>
    ),
  };
}

/**
 * The four main tabs, plus Work for approved handymen and Admin for admin accounts (an account is
 * never both, so there are five at most). The same concept keeps the same slot for every role:
 * Home first, Jobs second, the role's workspace (Work or Admin) third, Wallet second to last and
 * Profile last. Guests can open every tab: Jobs, Wallet and Profile show a "Log in to …" prompt
 * instead of personal data.
 *
 * Work and Admin are only hidden from the bar, not with `href: null`: Expo Router (SDK 58) redirects away
 * from a tab hidden that way, and on a cold start everyone is a guest until the session has been
 * restored, so an admin opening /admin from a link would land on Home. The pages guard themselves.
 */
export default function TabsLayout() {
  // The one access check for the tab bar: the Work tab, its badge and the handyman's jobs all follow it.
  const { access, recheck } = useHandymanAccess();
  return (
    <MyJobsProvider>
      <HandymanJobsProvider access={access}>
        <TabsWithBadges access={access} recheck={recheck} />
      </HandymanJobsProvider>
    </MyJobsProvider>
  );
}

/**
 * Badges are only for things the person can act on: open jobs to take (Work, approved handymen
 * only) and jobs waiting on the customer (Jobs). Zero shows nothing.
 */
function TabsWithBadges({ access, recheck }: { access: HandymanAccess; recheck: () => Promise<void> }) {
  const { color } = useTheme();
  const { t, tn } = useT();
  const jobs = useMyJobs();
  const needYou = jobs.status === "done" ? jobsNeedingYou(jobs.jobs) : 0;
  const open = useAvailableCount(access, recheck);
  const session = useSession();
  const admin = session.status === "signedIn" && session.user.type === "ADMIN";
  const handyman = access === "approved" || access === "lapsed";
  return (
    <Tabs
      tabBar={(props) => <TabBarWithJob {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: color.primary,
        tabBarInactiveTintColor: color.textMuted,
        tabBarStyle: { backgroundColor: color.surface, borderTopColor: color.border, borderTopWidth: 1 },
      }}
    >
      <Tabs.Screen name="index" options={tab(t("nav.home"), "home")} />
      <Tabs.Screen
        name="jobs"
        options={{
          ...tab(t("nav.jobs"), "jobs"),
          tabBarAccessibilityLabel: needYou > 0 ? tn("nav.jobsNeedYou", needYou) : t("nav.jobs"),
          tabBarBadge: needYou > 0 ? badgeText(needYou) : undefined,
          tabBarBadgeStyle: { backgroundColor: color.tabBadgeNeeds, color: color.tabBadgeNeedsText },
        }}
      />
      <Tabs.Screen
        name="work"
        options={{
          ...tab(t("nav.work"), "briefcase"),
          tabBarAccessibilityLabel: open > 0 ? (open > 99 ? t("nav.workOpenMany") : tn("nav.workOpen", open)) : t("nav.work"),
          tabBarBadge: open > 0 ? badgeText(open) : undefined,
          tabBarBadgeStyle: { backgroundColor: color.tabBadge, color: color.tabBadgeText },
          tabBarItemStyle: handyman ? undefined : { display: "none" },
        }}
      />
      <Tabs.Screen name="admin" options={{ ...tab(t("nav.admin"), "clipboardCheck"), tabBarItemStyle: admin ? undefined : { display: "none" } }} />
      <Tabs.Screen name="wallet" options={tab(t("nav.wallet"), "wallet")} />
      <Tabs.Screen name="profile" options={tab(t("nav.profile"), "profile")} />
    </Tabs>
  );
}
