// Shared set-up for route tests of the handyman's pages. Each file mocks the API modules itself.
import { act } from "@testing-library/react-native";
import { authApi } from "@/api/auth";
import { getConnectivity } from "@/api/connectivity";
import { handymanApi, type HandymanApplication } from "@/api/handyman";
import { handymanJobsApi } from "@/api/handymanJobs";
import { jobsApi } from "@/api/jobs";
import { tokenStore } from "@/auth/tokenStore";
import { clearHandymanCache } from "@/features/handyman/useHandymanApplications";
import { resetSharingForTests } from "@/features/tracking/sharing";
import { tokens } from "./authApiMock";
import { availableJob, handymanJob } from "./jobFixtures";

export const approval = (over: Partial<HandymanApplication> = {}): HandymanApplication => ({
  id: "Ap12abCD",
  trade: "PLUMBER",
  licenceType: "PUB",
  licenceNo: "PUB-1",
  realName: "Samuel Tan",
  status: "APPROVED",
  createdAt: "2026-11-20T10:00:00+08:00",
  hasDocument: true,
  rejectReason: null,
  reviewedAt: "2026-11-21T10:00:00+08:00",
  expiresOn: null,
  canReapply: false,
  suspended: false,
  suspendReason: null,
  ...over,
});

/** Fresh mocks with sensible answers, nobody signed in. */
export async function resetWork() {
  const auth = authApi as jest.Mocked<typeof authApi>;
  const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;
  const applications = handymanApi.applications as jest.Mock;
  jest.clearAllMocks();
  resetSharingForTests();
  Object.values(auth).forEach((f) => f.mockReset());
  Object.values(work).forEach((f) => (f as jest.Mock).mockReset());
  await act(async () => clearHandymanCache());
  auth.logout.mockResolvedValue({ loggedOut: true });
  auth.listAddresses.mockResolvedValue([]);
  applications.mockReset();
  applications.mockResolvedValue([approval()]);
  // Wallet and Profile ask for these; most tests don't care, so they stay loading.
  for (const f of [handymanApi.earnings, handymanApi.summary] as jest.Mock[]) {
    f.mockReset();
    f.mockReturnValue(new Promise(() => {}));
  }
  (jobsApi.list as jest.Mock).mockResolvedValue([]);
  work.available.mockResolvedValue({ approvedTrades: ["PLUMBER"], jobs: [availableJob()] });
  work.availableCount.mockResolvedValue({ count: 0 });
  work.list.mockResolvedValue([]);
  work.held.mockResolvedValue([]);
  work.offers.mockResolvedValue(null);
  work.get.mockResolvedValue(handymanJob());
  (getConnectivity as jest.Mock).mockResolvedValue({ status: "ok", color: "绿", timestamp: "t" });
  await tokenStore.clear();
}

export async function signInHandyman(type: "CUSTOMER" | "ADMIN" = "CUSTOMER") {
  await tokenStore.set("refresh-1");
  (authApi.refresh as jest.Mock).mockResolvedValue(tokens({ user: { ...tokens().user, type } }));
}
