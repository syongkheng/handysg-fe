import { screen } from "@testing-library/react-native";
import { renderWithTheme } from "@/test/render";
import { PageTitle } from "./PageTitle";

describe("PageTitle", () => {
  it("is a header with an optional muted line", async () => {
    await renderWithTheme(<PageTitle title="Profile" subtitle="rowan" />);
    expect(screen.getByRole("header", { name: "Profile" })).toBeOnTheScreen();
    expect(screen.getByText("rowan")).toBeOnTheScreen();
  });
  it("has no subtitle by default", async () => {
    await renderWithTheme(<PageTitle title="Jobs" />);
    expect(screen.getAllByText(/./)).toHaveLength(1);
  });
});
