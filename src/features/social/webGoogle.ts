import { env } from "@/config/env";
import { SocialError } from "./errors";

/** The little of Google Identity Services this uses (https://developers.google.com/identity/gsi/web/reference/js-reference). */
interface Gis {
  accounts: {
    id: {
      initialize: (o: { client_id: string; nonce: string; callback: (r: { credential?: string }) => void; auto_select?: boolean; cancel_on_tap_outside?: boolean }) => void;
      renderButton: (el: HTMLElement, o: { type: "standard"; theme: "outline" | "filled_black"; size: "large"; text: "continue_with"; shape: "rectangular"; width: number; locale?: string }) => void;
    };
  };
}
declare global {
  interface Window {
    google?: Gis;
  }
}

const SRC = "https://accounts.google.com/gsi/client";
let loading: Promise<Gis> | null = null;

export const webGoogleSupported = (): boolean => typeof document !== "undefined" && !!env.social.googleWebClientId;

/** Loads Google's script once. Rejects as "unavailable" when it can't be reached (offline, blocked). */
export function loadGis(): Promise<Gis> {
  if (typeof document === "undefined") return Promise.reject(new SocialError("unavailable"));
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  loading ??= new Promise<Gis>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => (window.google?.accounts?.id ? resolve(window.google) : reject(new SocialError("unavailable")));
    s.onerror = () => {
      loading = null;
      s.remove();
      reject(new SocialError("unavailable"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** Draws Google's own "Continue with Google" button into `el`. `onToken` gets each ID token, which carries `nonce`. */
export async function renderGoogleButton(el: HTMLElement, nonce: string, dark: boolean, width: number, onToken: (idToken: string) => void): Promise<void> {
  const clientId = env.social.googleWebClientId;
  if (!clientId) throw new SocialError("unavailable");
  const gis = await loadGis();
  gis.accounts.id.initialize({
    client_id: clientId,
    nonce,
    callback: (r) => {
      if (r.credential) onToken(r.credential);
    },
    auto_select: false,
    cancel_on_tap_outside: true,
  });
  el.replaceChildren();
  gis.accounts.id.renderButton(el, { type: "standard", theme: dark ? "filled_black" : "outline", size: "large", text: "continue_with", shape: "rectangular", width });
}
