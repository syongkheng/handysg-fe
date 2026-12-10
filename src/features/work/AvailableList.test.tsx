import { screen, waitFor } from "@testing-library/react-native";
import { handymanJobsApi, type AvailableJob } from "@/api/handymanJobs";
import { renderWithTheme } from "@/test/render";
import { AvailableList } from "./AvailableList";

jest.mock("@/api/handymanJobs", () => ({ handymanJobsApi: { available: jest.fn() } }));
jest.mock("@/auth/SessionProvider", () => {
  const actions = { getAccessToken: () => "t" };
  return { useSessionActions: () => actions };
});
jest.mock("@/components", () => ({ ...jest.requireActual("@/components"), useRegisterRefresh: jest.fn() }));
jest.mock("@/hooks/useOpenOnce", () => ({ useOpenOnce: () => jest.fn() }));
jest.mock("./useAvailableCount", () => ({ refreshAvailableCount: jest.fn() }));
jest.mock("./useRecheckAccess", () => ({ useRecheckAccess: jest.fn() }));
jest.mock("@/features/jobs/useLiveData", () => ({
  JOB_POLL_MS: 1000,
  useLiveData: (load: (s: AbortSignal) => Promise<unknown>) => {
    const { useEffect, useState } = jest.requireActual("react");
    const [state, setState] = useState({ status: "loading" });
    useEffect(() => {
      void load(new AbortController().signal).then((data) => setState({ status: "done", data, stale: false }));
    }, [load]);
    return { state, refresh: jest.fn(), reload: jest.fn() };
  },
}));

const job: AvailableJob = {
  id: "J1",
  trade: "PLUMBER",
  description: "Leaking tap",
  urgency: "URGENT",
  scheduledDate: null,
  timeSlot: null,
  postalSector: "56",
  area: "Bishan",
  district: 20,
  preferred: false,
  callOutFeeCents: 3500,
  openSince: new Date().toISOString(),
  photoCount: 0,
};

describe("AvailableList", () => {
  it("says how jobs are ordered above the cards", async () => {
    (handymanJobsApi.available as jest.Mock).mockResolvedValue({ jobs: [job] });
    await renderWithTheme(<AvailableList />);
    await waitFor(() => expect(screen.getByText("Urgent first, then your areas, then soonest.")).toBeTruthy());
    expect(screen.getByText("Bishan")).toBeTruthy();
  });

  it("omits the order line when there are no jobs", async () => {
    (handymanJobsApi.available as jest.Mock).mockResolvedValue({ jobs: [] });
    await renderWithTheme(<AvailableList />);
    await waitFor(() => expect(screen.getByText("No open jobs right now")).toBeTruthy());
    expect(screen.queryByText(/Urgent first/)).toBeNull();
  });
});
