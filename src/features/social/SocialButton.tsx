import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, View, type LayoutChangeEvent } from "react-native";
import { ApiError } from "@/api/ApiError";
import { socialApi, type SocialProvider, type SocialToken } from "@/api/social";
import { AppText } from "@/components";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { SocialError } from "./errors";
import { GoogleLogo } from "./logos";
import { appleModule } from "./nativeApple";
import { renderGoogleButton } from "./webGoogle";
import { useSocialSignIn } from "./useSocialSignIn";

interface Props {
  provider: SocialProvider;
  /** Gets the provider's ID token and its nonce. Only ever called with a real token (never on cancel). */
  onToken: (token: SocialToken) => void | Promise<void>;
  /** Something went wrong getting the token (not a cancel). Use `socialErrorMessage`. */
  onError: (e: unknown) => void;
  disabled?: boolean;
}

/**
 * "Continue with Google" / "Continue with Apple". Native: Google is a neutral outline button (44px or more,
 * theme tokens, Google's G in its own colours) and Apple is Apple's own system button, which is the only way to
 * stay inside Apple's branding rules. Web: Google's own rendered button (Google Identity Services); Apple isn't
 * offered there (expo-apple-authentication is iOS only).
 */
export function SocialButton(props: Props) {
  if (props.provider === "apple") return <AppleButton {...props} />;
  return Platform.OS === "web" ? <GoogleWebButton {...props} /> : <GoogleNativeButton {...props} />;
}

function GoogleNativeButton({ onToken, onError, disabled }: Props) {
  const { color } = useTheme();
  const { t } = useT();
  const { start, busy } = useSocialSignIn("google");
  const [focused, setFocused] = useState(false);
  const off = disabled || busy;

  async function press() {
    try {
      const token = await start();
      if (token) await onToken(token);
    } catch (e) {
      onError(e);
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("social.google")}
      accessibilityState={{ disabled: !!off, busy }}
      disabled={off}
      onPress={press}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        {
          minHeight: size.buttonHeight,
          borderRadius: radius.md,
          paddingHorizontal: space[5],
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: space[3],
          backgroundColor: pressed ? color.surfaceMuted : color.surface,
          borderWidth: 1,
          borderColor: color.borderStrong,
          opacity: off ? 0.5 : 1,
        },
        focused && { outlineStyle: "solid", outlineWidth: 3, outlineColor: color.focusRing, outlineOffset: 0 },
      ]}
    >
      <GoogleLogo />
      <AppText variant="md" weight={600}>
        {t("social.google")}
      </AppText>
    </Pressable>
  );
}

function AppleButton({ onToken, onError, disabled }: Props) {
  const { scheme } = useTheme();
  const { t } = useT();
  const { start, busy } = useSocialSignIn("apple");
  const apple = appleModule();
  if (!apple) return null;
  const Native = apple.AppleAuthenticationButton;

  async function press() {
    if (disabled || busy) return;
    try {
      const token = await start();
      if (token) await onToken(token);
    } catch (e) {
      onError(e);
    }
  }

  return (
    <View accessibilityLabel={t("social.apple")} style={{ opacity: disabled || busy ? 0.5 : 1 }} pointerEvents={disabled || busy ? "none" : "auto"}>
      <Native
        buttonType={apple.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={scheme === "dark" ? apple.AppleAuthenticationButtonStyle.WHITE : apple.AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={radius.md}
        onPress={press}
        style={{ width: "100%", height: size.buttonHeight }}
      />
    </View>
  );
}

/** Google's own button, drawn by their script into a box as wide as the column (200 to 400px, their limits). */
function GoogleWebButton({ onToken, onError }: Props) {
  const { scheme } = useTheme();
  const box = useRef<unknown>(null);
  const [width, setWidth] = useState(0);
  const [nonce, setNonce] = useState<string>();
  const [round, setRound] = useState(0);
  const handler = useRef({ onToken, onError });
  useEffect(() => {
    handler.current = { onToken, onError };
  });

  // A one-use nonce for each round: a new one after every token, and when the old one would have expired.
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    socialApi
      .nonce()
      .then((r) => {
        if (!live) return;
        setNonce(r.nonce);
        timer = setTimeout(() => setRound((n) => n + 1), Math.max(30, r.expiresInSeconds - 30) * 1000);
      })
      .catch((e: unknown) => live && handler.current.onError(e instanceof ApiError ? e : new SocialError("failed")));
    return () => {
      live = false;
      if (timer) clearTimeout(timer);
    };
  }, [round]);

  useEffect(() => {
    const el = box.current as HTMLElement | null;
    if (!nonce || !width || !el) return;
    renderGoogleButton(el, nonce, scheme === "dark", Math.min(400, Math.max(200, Math.floor(width))), (idToken) => {
      void Promise.resolve(handler.current.onToken({ provider: "google", idToken, nonce }))
        .catch((e: unknown) => handler.current.onError(e))
        .finally(() => setRound((n) => n + 1));
    }).catch((e: unknown) => handler.current.onError(e));
  }, [nonce, width, scheme]);

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: "center", minHeight: size.buttonHeight }}>
      <View ref={box as never} />
    </View>
  );
}
