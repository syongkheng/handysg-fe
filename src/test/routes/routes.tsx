// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
import RootLayout from "@/app/_layout";
import NotFoundScreen from "@/app/+not-found";
import TabsLayout from "@/app/(tabs)/_layout";
import HomeScreen from "@/app/(tabs)/index";
import AdminScreen from "@/app/(tabs)/admin";
import AdminApplicationScreen from "@/app/admin/[id]";
import JobsScreen from "@/app/(tabs)/jobs";
import ProfileScreen from "@/app/(tabs)/profile";
import WalletScreen from "@/app/(tabs)/wallet";
import WorkScreen from "@/app/(tabs)/work";
import WorkJobScreen from "@/app/work/[id]";
import PreferencesScreen from "@/app/work/preferences";
import DiagnosticsScreen from "@/app/diagnostics";
import AuthLayout from "@/app/(auth)/_layout";
import LoginScreen from "@/app/(auth)/login";
import RegisterDateOfBirthStep from "@/app/(auth)/register/index";
import RegisterPasswordStep from "@/app/(auth)/register/password";
import RegisterTermsScreen from "@/app/(auth)/register/terms";
import RegisterPrivacyScreen from "@/app/(auth)/register/privacy";
import DateOfBirthScreen from "@/app/date-of-birth";
import TermsScreen from "@/app/terms";
import HelpScreen from "@/app/help";
import RegisterEmailStep from "@/app/(auth)/register/email";
import RegisterAddressStep from "@/app/(auth)/register/address";
import VerifyScreen from "@/app/(auth)/verify";
import ForgotPasswordScreen from "@/app/(auth)/forgot-password/index";
import ForgotPasswordCodeScreen from "@/app/(auth)/forgot-password/code";
import ForgotPasswordNewScreen from "@/app/(auth)/forgot-password/new";
import ChangePasswordScreen from "@/app/account/password";
import SignInMethodsScreen from "@/app/account/sign-in-methods";
import SocialSignUpScreen from "@/app/(auth)/social/signup";
import SocialLinkScreen from "@/app/(auth)/social/link";
import ExportScreen from "@/app/account/export";
import DeleteAccountScreen from "@/app/account/delete";
import BookScreen from "@/app/book/[trade]";
import AddressesScreen from "@/app/addresses";
import FavouritesScreen from "@/app/favourites";
import StatementsScreen from "@/app/statements/index";
import StatementScreen from "@/app/statements/[jobId]";
import SupportScreen from "@/app/support/index";
import NewSupportScreen from "@/app/support/new";
import SupportThreadScreen from "@/app/support/[id]";
import MembershipScreen from "@/app/membership";
import HandymanScreen from "@/app/handyman";
import ApprovedTradeScreen from "@/app/handyman/[trade]";
import JobDetailScreen from "@/app/job/[id]";
import PrivacyScreen from "@/app/privacy";
import AdminReportScreen from "@/app/admin/report/[id]";
import AdminJobScreen from "@/app/admin/job/[id]";
import AdminSupportScreen from "@/app/admin/support/[id]";
import HandymanReportScreen from "@/app/work/[id]/report";
import CustomerReportScreen from "@/app/job/[id]/report";
import NotificationsScreen from "@/app/notifications";
import CustomerMessagesScreen from "@/app/job/[id]/messages";
import OfferMessagesScreen from "@/app/job/[id]/offers/[offerId]";
import HandymanMessagesScreen from "@/app/work/[id]/messages";
import DataUsageScreen from "@/app/data-usage";
import LanguageScreen from "@/app/language";

/** The app's real route tree, for expo-router's renderRouter. */
export const appRoutes = {
  _layout: RootLayout,
  "(tabs)/_layout": TabsLayout,
  "(tabs)/index": HomeScreen,
  "(tabs)/jobs": JobsScreen,
  "(tabs)/work": WorkScreen,
  "(tabs)/wallet": WalletScreen,
  "(tabs)/profile": ProfileScreen,
  "(tabs)/admin": AdminScreen,
  "(auth)/_layout": AuthLayout,
  "(auth)/login": LoginScreen,
  "(auth)/register/index": RegisterDateOfBirthStep,
  "(auth)/register/password": RegisterPasswordStep,
  "(auth)/register/terms": RegisterTermsScreen,
  "(auth)/register/privacy": RegisterPrivacyScreen,
  "(auth)/register/email": RegisterEmailStep,
  "(auth)/register/address": RegisterAddressStep,
  "(auth)/verify": VerifyScreen,
  "(auth)/forgot-password/index": ForgotPasswordScreen,
  "(auth)/forgot-password/code": ForgotPasswordCodeScreen,
  "(auth)/forgot-password/new": ForgotPasswordNewScreen,
  "(auth)/social/signup": SocialSignUpScreen,
  "(auth)/social/link": SocialLinkScreen,
  "account/password": ChangePasswordScreen,
  "account/sign-in-methods": SignInMethodsScreen,
  "account/export": ExportScreen,
  "account/delete": DeleteAccountScreen,
  "book/[trade]": BookScreen,
  addresses: AddressesScreen,
  favourites: FavouritesScreen,
  membership: MembershipScreen,
  "statements/index": StatementsScreen,
  "statements/[jobId]": StatementScreen,
  "support/index": SupportScreen,
  "support/new": NewSupportScreen,
  "support/[id]": SupportThreadScreen,
  notifications: NotificationsScreen,
  handyman: HandymanScreen,
  "handyman/[trade]": ApprovedTradeScreen,
  "job/[id]": JobDetailScreen,
  "job/[id]/report": CustomerReportScreen,
  "job/[id]/messages": CustomerMessagesScreen,
  "job/[id]/offers/[offerId]": OfferMessagesScreen,
  "work/preferences": PreferencesScreen,
  "work/[id]": WorkJobScreen,
  "work/[id]/report": HandymanReportScreen,
  "work/[id]/messages": HandymanMessagesScreen,
  "admin/[id]": AdminApplicationScreen,
  "admin/report/[id]": AdminReportScreen,
  "admin/job/[id]": AdminJobScreen,
  "admin/support/[id]": AdminSupportScreen,
  diagnostics: DiagnosticsScreen,
  "date-of-birth": DateOfBirthScreen,
  terms: TermsScreen,
  help: HelpScreen,
  privacy: PrivacyScreen,
  "data-usage": DataUsageScreen,
  language: LanguageScreen,
  "+not-found": NotFoundScreen,
};
