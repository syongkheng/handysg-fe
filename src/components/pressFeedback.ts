import { useReducedMotion } from "@/hooks/useReducedMotion";

/** How far a card, tile or button shrinks while pressed (design system "Motion"). Transforms don't move the layout. */
export const PRESS_SCALE = 0.98;

/** `style` for a pressed Pressable: a slight shrink, none with reduced motion. Put it in the style array. */
export function usePressScale() {
  const reduced = useReducedMotion();
  return (pressed: boolean) => (pressed && !reduced ? { transform: [{ scale: PRESS_SCALE }] } : undefined);
}

/**
 * The one press language: a pressed control shrinks slightly (`usePressScale`, none with reduced motion) and
 * shows a state change that needs no motion. Filled controls with no hover colour (danger, warning) dim to this;
 * quiet controls (text links, pencil, icon-only) dim to `PRESSED_QUIET_OPACITY`; surfaces go `surface-muted`.
 */
export const PRESSED_FILL_OPACITY = 0.85;
export const PRESSED_QUIET_OPACITY = 0.6;
