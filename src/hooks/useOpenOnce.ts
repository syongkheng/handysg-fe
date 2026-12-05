import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useRef } from "react";

/** One page per tap: a double tap on a card would otherwise stack two. Ready again once back in focus. */
export function useOpenOnce() {
  const router = useRouter();
  const opening = useRef(false);
  useFocusEffect(
    useCallback(() => {
      opening.current = false;
    }, []),
  );
  return useCallback(
    (href: Href) => {
      if (opening.current) return;
      opening.current = true;
      router.push(href);
    },
    [router],
  );
}
