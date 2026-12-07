import { fireEvent, screen } from "@testing-library/react-native";
import { Pressable, StyleSheet, Text } from "react-native";
import { renderWithTheme } from "@/test/render";
import { color } from "@/theme/tokens.generated";
import { OptionCard } from "./OptionCard";

describe("OptionCard", () => {
  it("grows to its parent's height only with fill", async () => {
    await renderWithTheme(
      <>
        <OptionCard title="Filled" hint="h" selected={false} onPress={jest.fn()} fill />
        <OptionCard title="Plain" hint="h" selected={false} onPress={jest.fn()} />
      </>,
    );
    expect(StyleSheet.flatten(screen.getByRole("radio", { name: "Filled. h" }).props.style).flexGrow).toBe(1);
    expect(StyleSheet.flatten(screen.getByRole("radio", { name: "Plain. h" }).props.style).flexGrow).toBeUndefined();
  });

  it("is a radio named by its title and hint, and calls onPress", async () => {
    const onPress = jest.fn();
    await renderWithTheme(<OptionCard title="Readable" hint="Decrypted for you." selected={false} onPress={onPress} />);
    const radio = screen.getByRole("radio", { name: "Readable. Decrypted for you." });
    expect(radio).not.toBeChecked();
    await fireEvent.press(radio);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("can't be chosen while disabled, and says so", async () => {
    const onPress = jest.fn();
    await renderWithTheme(<OptionCard title="Stored" hint="h" selected={false} onPress={onPress} disabled />);
    const radio = screen.getByRole("radio", { name: "Stored. h" });
    expect(radio).toBeDisabled();
    await fireEvent.press(radio);
    expect(onPress).not.toHaveBeenCalled();
  });

  it.each(["light", "dark"] as const)("looks disabled in %s: muted fill and title, dashed border", async (theme) => {
    await renderWithTheme(<OptionCard title="Stored" hint="Why not." selected={false} onPress={jest.fn()} disabled />, { preference: theme });
    expect(StyleSheet.flatten(screen.getByRole("radio", { name: "Stored. Why not." }).props.style)).toMatchObject({
      borderStyle: "dashed",
      borderColor: color[theme].borderStrong,
      backgroundColor: color[theme].surfaceMuted,
    });
    for (const text of ["Stored", "Why not."]) expect(StyleSheet.flatten(screen.getByText(text).props.style).color).toBe(color[theme].textMuted);
  });

  it("keeps a disabled selection recognisable, in grey", async () => {
    await renderWithTheme(<OptionCard title="Stored" hint="h" selected onPress={jest.fn()} disabled />);
    const radio = screen.getByRole("radio", { name: "Stored. h" });
    expect(radio).toBeChecked();
    expect(StyleSheet.flatten(radio.props.style)).toMatchObject({ borderWidth: 2, borderColor: color.light.textMuted, backgroundColor: color.light.surfaceMuted });
  });

  it("shows the selected state: checked, 2px primary border on primary-subtle", async () => {
    await renderWithTheme(<OptionCard title="Readable" hint="h" selected onPress={jest.fn()} />);
    const radio = screen.getByRole("radio", { name: "Readable. h" });
    expect(radio).toBeChecked();
    expect(StyleSheet.flatten(radio.props.style)).toMatchObject({
      borderWidth: 2,
      borderColor: color.light.primary,
      backgroundColor: color.light.primarySubtle,
    });
  });

  it("uses a 1px border on the surface when not selected", async () => {
    await renderWithTheme(<OptionCard title="Stored" hint="h" selected={false} onPress={jest.fn()} />);
    expect(StyleSheet.flatten(screen.getByRole("radio", { name: "Stored. h" }).props.style)).toMatchObject({
      borderWidth: 1,
      borderColor: color.light.border,
      backgroundColor: color.light.surface,
    });
  });

  it("renders `trailing` inside the card; pressing it runs its own handler, not the card's", async () => {
    const onPress = jest.fn();
    const onEdit = jest.fn();
    await renderWithTheme(
      <OptionCard
        title="Home"
        hint="406 ANG MO KIO AVENUE 10"
        selected={false}
        onPress={onPress}
        trailing={
          <Pressable accessibilityRole="button" accessibilityLabel="Edit Home" onPress={onEdit}>
            <Text>pencil</Text>
          </Pressable>
        }
      />,
    );
    const radio = screen.getByRole("radio", { name: /^Home\. 406 ANG MO KIO AVENUE 10/ });
    expect(radio).toContainElement(screen.getByRole("button", { name: "Edit Home" }));
    await fireEvent.press(screen.getByRole("button", { name: "Edit Home" }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("renders nothing extra without `trailing`", async () => {
    await renderWithTheme(<OptionCard title="Home" hint="h" selected={false} onPress={jest.fn()} />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
