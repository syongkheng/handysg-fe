/** @jest-environment node */
// What a browser gets: react-native-web ignores accessibilityState, so the radio needs aria-checked.
import type { ReactElement } from "react";
import { ThemeProvider } from "@/theme";
import { OptionCard } from "./OptionCard";

jest.mock("react-native", () => jest.requireActual("react-native-web"));
// Only the text component: the rest of the barrel needs native modules.
jest.mock("@/components", () => ({ AppText: jest.requireActual("@/components/AppText").AppText }));

// No types are installed for react-dom.
const { renderToStaticMarkup } = jest.requireActual<{ renderToStaticMarkup: (el: ReactElement) => string }>("react-dom/server");

it.each([true, false])("tells a browser whether the radio is checked (%s)", (selected) => {
  const html = renderToStaticMarkup(
    <ThemeProvider initialPreference="light">
      <OptionCard title="Reject" hint="h" selected={selected} onPress={() => {}} />
    </ThemeProvider>,
  );
  expect(html).toContain('role="radio"');
  expect(html).toContain(`aria-checked="${selected}"`);
});
