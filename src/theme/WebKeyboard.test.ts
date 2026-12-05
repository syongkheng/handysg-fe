import { focusCss, onOptionKey } from "./WebKeyboard";

// A stand-in for the few DOM calls the handler makes.
function radio(group: object | null = null) {
  return { matches: () => true, closest: () => group, click: jest.fn(), focus: jest.fn() };
}
const press = (target: object, key: string, repeat = false) => {
  const e = { target, key, repeat, preventDefault: jest.fn() };
  onOptionKey(e as unknown as KeyboardEvent);
  return e;
};

describe("keyboard use of options on the web", () => {
  it("picks the focused option with Space, once, without scrolling", () => {
    const r = radio();
    expect(press(r, " ").preventDefault).toHaveBeenCalled();
    press(r, " ", true);
    expect(r.click).toHaveBeenCalledTimes(1);
  });

  it("moves focus with the arrows, wrapping, without picking", () => {
    const radios: ReturnType<typeof radio>[] = [];
    const group = { querySelectorAll: () => radios };
    radios.push(radio(group), radio(group));
    press(radios[0], "ArrowDown");
    press(radios[0], "ArrowUp");
    expect(radios[1].focus).toHaveBeenCalledTimes(2);
    expect(radios[0].click).not.toHaveBeenCalled();
    expect(radios[1].click).not.toHaveBeenCalled();
  });

  it("leaves other keys and other controls alone", () => {
    expect(press(radio(), "a").preventDefault).not.toHaveBeenCalled();
    const input = { ...radio(), matches: () => false };
    expect(press(input, " ").preventDefault).not.toHaveBeenCalled();
    expect(input.click).not.toHaveBeenCalled();
  });

  it("draws a 3px ring in the theme's focus colour", () => {
    expect(focusCss("red")).toContain("outline: 3px solid red");
  });
});
