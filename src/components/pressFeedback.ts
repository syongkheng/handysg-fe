import { useReducedMotion } from "@/hooks/useReducedMotion";

/** How far a card, tile or button shrinks while pressed (design system "Motion"). Transforms don't move the layout. */
export const PRESS_SCALE = 0.98;

/** `style` for a pressed Pressable: a slight shrink, none with reduced motion. Put it in the style array. */
export function usePressScale() {
  const reduced = useReducedMotion();
  return (pressed: boolean) => (pressed && !reduced ? { transform: [{ scale: PRESS_SCALE }] } : undefined);
}
