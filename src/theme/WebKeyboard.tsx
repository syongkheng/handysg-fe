import { useEffect } from "react";
import { Platform } from "react-native";
import { useTheme } from "./ThemeProvider";

const OPTION = '[role="radio"], [role="checkbox"]';
const ARROWS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Space picks the focused radio or checkbox, and the arrow keys move between the radios of a group.
 * react-native-web only gives Space to buttons, so without this it just scrolls the page. Arrows move
 * the focus only: some choices act at once (the default address), so moving past one mustn't pick it.
 */
export function onOptionKey(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null;
  if (!target?.matches?.(OPTION) || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === " ") {
    e.preventDefault();
    if (!e.repeat) target.click();
    return;
  }
  const step = ARROWS[e.key];
  const group = step ? target.closest('[role="radiogroup"]') : null;
  if (!group) return;
  e.preventDefault();
  const radios = Array.from(group.querySelectorAll<HTMLElement>('[role="radio"]:not([aria-disabled="true"])'));
  const at = radios.indexOf(target);
  if (at >= 0) radios[(at + step + radios.length) % radios.length].focus();
}

/**
 * The 3px color-focus-ring outline on keyboard focus, for every control. :where() keeps it as weak
 * as a component's own style, so those that draw their own ring (Button, the approved badge) still
 * win. Rows inside a clipped card draw theirs inwards.
 */
export const focusCss = (ring: string): string =>
  `:where(a, button, [tabindex]):focus-visible { outline: 3px solid ${ring}; outline-offset: 0 }\n` +
  `:where([role="link"]):focus-visible { outline-offset: -3px }`;

/** Keyboard support for the web build. Draws nothing, and does nothing on phones. */
export function WebKeyboard() {
  const { color } = useTheme();

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const style = document.createElement("style");
    style.textContent = focusCss(color.focusRing);
    // First in the head, so react-native-web's own styles come after it.
    document.head.prepend(style);
    return () => style.remove();
  }, [color.focusRing]);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    document.addEventListener("keydown", onOptionKey);
    return () => document.removeEventListener("keydown", onOptionKey);
  }, []);

  return null;
}
