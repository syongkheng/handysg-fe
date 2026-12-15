import { fireEvent, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { renderWithTheme } from "@/test/render";
import { ErrorState } from "./ErrorState";

describe("ErrorState", () => {
  it("says what failed, why, and offers Try again", async () => {
    const onRetry = jest.fn();
    await renderWithTheme(<ErrorState title="Can't load your jobs" onRetry={onRetry}>Check your connection.</ErrorState>);
    expect(screen.getByRole("alert", { name: "Can't load your jobs" })).toBeOnTheScreen();
    expect(screen.getByText("Can't load your jobs")).toBeOnTheScreen();
    expect(screen.getByText("Check your connection.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("has no button when there is nothing to retry", async () => {
    await renderWithTheme(<ErrorState title="Gone" />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("ErrorState renders in the page", () => {
  it("keeps other content", async () => {
    await renderWithTheme(
      <>
        <Text>Before</Text>
        <ErrorState title="Oops" />
      </>,
    );
    expect(screen.getByText("Before")).toBeOnTheScreen();
  });
});
