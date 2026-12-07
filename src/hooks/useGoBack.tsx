import { usePathname, useRouter, type Href } from "expo-router";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

const TAB_PATHS = ["/", "/jobs", "/work", "/wallet", "/admin", "/profile"];

/** True while the page on top is the one a link opened the app at. */
const OpenedByLink = createContext(false);

/**
 * Remembers the page the app was opened at. A link puts only Home under that page (the root
 * layout's anchor), so "back" there would lead Home whatever its button says. Forgotten once a tab
 * is reached: from then on the history is the person's own.
 */
export function LaunchPage({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [launched, setLaunched] = useState<string | undefined>(pathname);
  if (launched !== undefined && TAB_PATHS.includes(pathname)) setLaunched(undefined);
  return <OpenedByLink.Provider value={launched === pathname}>{children}</OpenedByLink.Provider>;
}

/** Leaves a pushed page: back to where it was opened from, or to `fallbackHref` when a link opened it. */
export function useGoBack(fallbackHref: Href): () => void {
  const router = useRouter();
  const byLink = useContext(OpenedByLink);
  return useCallback(() => {
    if (byLink && fallbackHref !== "/") router.dismissTo(fallbackHref);
    else if (router.canGoBack()) router.back();
    else router.replace(fallbackHref);
  }, [byLink, fallbackHref, router]);
}
