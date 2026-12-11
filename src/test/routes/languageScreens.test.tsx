// Screens converted in HFE-24 draw their text from the catalog in every language: register, account delete,
// the handyman's job page and the handyman application page. Expected text comes from the catalogs themselves.
import { screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { handymanJobsApi } from "@/api/handymanJobs";
import { handymanApi } from "@/api/handyman";
import { tokenStore } from "@/auth/tokenStore";
import { resetLanguage, setLanguage } from "@/i18n";
import type { LocaleCode } from "@/i18n";
import { account } from "@/i18n/messages/account";
import { common } from "@/i18n/messages/common";
import { handyman } from "@/i18n/messages/handyman";
import { social } from "@/i18n/messages/social";
import { workjob } from "@/i18n/messages/workjob";
import { tokens } from "@/test/authApiMock";
import { handymanJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { authApi } from "@/api/auth";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/account", () => ({ accountApi: { requestExport: jest.fn(), startDeletion: jest.fn(), confirmDeletion: jest.fn() } }));
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());

const LOCALES: LocaleCode[] = ["en", "zh", "ms", "ta"];
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;
const word = (area: Record<LocaleCode, Record<string, unknown>>, locale: LocaleCode, key: string) => area[locale][key] as string;

afterEach(() => resetLanguage());

describe.each(LOCALES)("converted screens in %s", (locale) => {
  it("register's first step", async () => {
    setLanguage(locale);
    await renderRouter(appRoutes, { initialUrl: "/register" });
    expect(await screen.findByRole("header", { name: word(common, locale, "common.createAccount") })).toBeOnTheScreen();
  });

  it("account delete's title", async () => {
    await tokenStore.set("refresh-1");
    (authApi.refresh as jest.Mock).mockResolvedValue(tokens());
    (handymanApi.applications as jest.Mock).mockResolvedValue([]);
    setLanguage(locale);
    await renderRouter(appRoutes, { initialUrl: "/account/delete" });
    expect(await screen.findByRole("header", { name: word(account, locale, "account.deleteAccount") })).toBeOnTheScreen();
  });

  it("the handyman's job page", async () => {
    await resetWork();
    await signInHandyman();
    setLanguage(locale);
    work.get.mockResolvedValue(handymanJob());
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
    expect(await screen.findByText(word(workjob, locale, "workjob.address"))).toBeOnTheScreen();
  });

  it("the handyman application page", async () => {
    await resetWork();
    await signInHandyman();
    (handymanApi.applications as jest.Mock).mockResolvedValue([]);
    setLanguage(locale);
    await renderRouter(appRoutes, { initialUrl: "/handyman" });
    expect(await screen.findByText(word(handyman, locale, "handyman.yourTrade"))).toBeOnTheScreen();
  });

  it("the social sign-up page", async () => {
    setLanguage(locale);
    await renderRouter(appRoutes, { initialUrl: "/social/signup" });
    expect(await screen.findByText(word(social, locale, "social.signup.expired"))).toBeOnTheScreen();
  });
});
