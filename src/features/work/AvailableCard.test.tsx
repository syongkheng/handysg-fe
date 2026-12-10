import { fireEvent, screen } from "@testing-library/react-native";
import type { AvailableJob } from "@/api/handymanJobs";
import { renderWithTheme } from "@/test/render";
import { AvailableCard } from "./AvailableCard";

const job: AvailableJob = {
  id: "J1",
  trade: "PLUMBER",
  description: "Kitchen tap is leaking badly\nunder the sink",
  urgency: "SCHEDULED",
  scheduledDate: "2099-01-05",
  timeSlot: "MORNING",
  postalSector: "56",
  area: "Ang Mo Kio, Yio Chu Kang and Seletar",
  district: 20,
  preferred: true,
  callOutFeeCents: 3500,
  openSince: new Date().toISOString(),
  photoCount: 2,
};

describe("AvailableCard", () => {
  it("shows the facts a handyman decides on", async () => {
    await renderWithTheme(<AvailableCard job={job} onPress={jest.fn()} />);
    expect(screen.getByText("Kitchen tap is leaking badly")).toBeTruthy();
    expect(screen.getByText("When")).toBeTruthy();
    expect(screen.getByText("Area")).toBeTruthy();
    expect(screen.getByText("Ang Mo Kio, Yio Chu Kang and Seletar")).toBeTruthy();
    expect(screen.getByText(/9am – 12pm/)).toBeTruthy();
    expect(screen.getByText("Call-out fee")).toBeTruthy();
    expect(screen.getByText("S$35.00")).toBeTruthy();
    expect(screen.getByText("Your area")).toBeTruthy();
    expect(screen.getByText(/2 photos/)).toBeTruthy();
  });

  it("is one button for the whole card", async () => {
    const onPress = jest.fn();
    await renderWithTheme(<AvailableCard job={{ ...job, urgency: "URGENT", scheduledDate: null, timeSlot: null }} onPress={onPress} />);
    expect(screen.getByText("Urgent · now")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: /Call-out fee S\$35\.00/ }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
