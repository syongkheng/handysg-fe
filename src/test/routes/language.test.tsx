// A language switch redraws the screens with that language's catalog text (HFE-23).
import { screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { authApi, type SavedAddress } from "@/api/auth";
import { getConnectivity } from "@/api/connectivity";
import { jobsApi } from "@/api/jobs";
import { tokenStore } from "@/auth/tokenStore";
import { resetLanguage, setLanguage } from "@/i18n";
import type { LocaleCode } from "@/i18n";
import { tokens } from "@/test/authApiMock";
import { customerJob } from "@/test/jobFixtures";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/jobs", () => ({
  jobsApi: { options: jest.fn(), post: jest.fn(), list: jest.fn(), get: jest.fn(), update: jest.fn(), cancel: jest.fn(), rate: jest.fn(), addPhoto: jest.fn(), removePhoto: jest.fn() },
}));
const auth = authApi as jest.Mocked<typeof authApi>;
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;

const HOME: SavedAddress = { id: "AdHome01", label: "Home", isDefault: true, postalCode: "560406", line1: "406 ANG MO KIO AVENUE 10", floor: "05", unit: "123" };
const OTHER: LocaleCode[] = ["zh", "ms", "ta"];

beforeEach(async () => {
  jest.clearAllMocks();
  Object.values(auth).forEach((f) => f.mockReset());
  Object.values(jobs).forEach((f) => f.mockReset());
  auth.listAddresses.mockResolvedValue([HOME]);
  jobs.list.mockResolvedValue([]);
  jobs.get.mockResolvedValue(customerJob({ address: HOME }));
  (getConnectivity as jest.Mock).mockResolvedValue({ status: "ok", color: "绿", timestamp: "t" });
  await tokenStore.clear();
});
afterEach(() => resetLanguage());

const HOME_TEXT: Record<string, { question: string; hi: string }> = {
  zh: { question: "需要修什么？", hi: "您好" },
  ms: { question: "Apa yang perlu dibaiki?", hi: "Hai" },
  ta: { question: "எதைச் சரிசெய்ய வேண்டும்?", hi: "வணக்கம்" },
};
const JOB_TEXT: Record<string, { title: string; fee: string }> = {
  zh: { title: "水喉师傅工单", fee: "上门费" },
  ms: { title: "Kerja Tukang paip", fee: "Yuran panggilan" },
  ta: { title: "குழாய் பழுதுபார்ப்பவர் வேலை", fee: "வருகைக் கட்டணம்" },
};

describe.each(OTHER)("Home in %s", (locale) => {
  it("shows the question and greeting in that language, not English", async () => {
    setLanguage(locale);
    await renderRouter(appRoutes, { initialUrl: "/" });
    expect(await screen.findByRole("header", { name: HOME_TEXT[locale].question })).toBeOnTheScreen();
    expect(screen.getByText(HOME_TEXT[locale].hi)).toBeOnTheScreen();
    expect(screen.queryByText("What needs fixing?")).toBeNull();
  });
});

describe.each(OTHER)("Job page in %s", (locale) => {
  it("shows the page title and the call-out fee row in that language", async () => {
    await tokenStore.set("refresh-1");
    auth.refresh.mockResolvedValue(tokens());
    setLanguage(locale);
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
    expect(await screen.findByRole("header", { name: JOB_TEXT[locale].title })).toBeOnTheScreen();
    expect(screen.getByText(JOB_TEXT[locale].fee)).toBeOnTheScreen();
    expect(screen.queryByText("Call-out fee")).toBeNull();
    // The user's own words are never translated.
    expect(screen.getByText("Leaking pipe. Under the kitchen sink.")).toBeOnTheScreen();
  });
});
