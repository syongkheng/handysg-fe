import { act, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { renderWithTheme } from "@/test/render";
import { Screen, useRegisterRefresh } from "./Screen";

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: jest.requireActual("react-native").View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

function List({ refresh }: { refresh: () => Promise<void> }) {
  useRegisterRefresh(refresh);
  return <Text>List</Text>;
}

// The real control is native; a stand-in that keeps its props lets the test pull it.
jest.mock("react-native/Libraries/Components/RefreshControl/RefreshControl", () => {
  const { createElement } = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  return { __esModule: true, default: (props: object) => createElement(View, { testID: "pull", ...props }) };
});
const control = () => screen.queryByTestId("pull");

describe("Screen pull to refresh", () => {
  it("has no pull to refresh unless something joins", async () => {
    await renderWithTheme(
      <Screen>
        <Text>Plain</Text>
      </Screen>,
    );
    expect(control()).toBeNull();
  });

  it("refreshes a list that joined, once, when pulled", async () => {
    const refresh = jest.fn(() => Promise.resolve());
    await renderWithTheme(
      <Screen>
        <List refresh={refresh} />
      </Screen>,
    );
    await act(async () => (control()!.props.onRefresh as () => Promise<void>)());
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("takes an explicit onRefresh", async () => {
    const onRefresh = jest.fn();
    await renderWithTheme(
      <Screen onRefresh={onRefresh} refreshing>
        <Text>Plain</Text>
      </Screen>,
    );
    expect(control()!.props.refreshing).toBe(true);
    (control()!.props.onRefresh as () => void)();
    expect(onRefresh).toHaveBeenCalled();
  });
});
