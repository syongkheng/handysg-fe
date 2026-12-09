import { fireEvent, screen } from "@testing-library/react-native";
import { renderWithTheme } from "@/test/render";
import { EmptyState } from "./EmptyState";

describe("EmptyState", () => {
  it("has a title and one soft line", async () => {
    await renderWithTheme(<EmptyState icon="bell" title="Nothing new yet">Updates show up here.</EmptyState>);
    expect(screen.getByRole("header", { name: "Nothing new yet" })).toBeOnTheScreen();
    expect(screen.getByText("Updates show up here.")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("offers at most one action", async () => {
    const onPress = jest.fn();
    await renderWithTheme(
      <EmptyState icon="jobs" title="No jobs yet" action={{ label: "Book a job", onPress }}>
        Book one from Home.
      </EmptyState>,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Book a job" }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });
});
