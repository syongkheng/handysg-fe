import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { PageTitle, Screen } from "@/components";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { SignInPrompt } from "./SignInPrompt";

/** A tab's guest view: the tab title, a "Log in to …" card, optional extras below it, and an optional pinned footer. */
export function GuestTab({ title, reason, children, footer }: { title: string; reason: string; children?: ReactNode; footer?: ReactNode }) {
  const router = useRouter();
  const { t } = useT();
  return (
    <Screen edges={["top", "left", "right"]} footer={footer} gap={space[6]}>
      <PageTitle title={title} />
      <SignInPrompt
        title={t("settings.guestTitle")}
        reason={reason}
        onLogIn={() => router.push({ pathname: "/login", params: { reason } })}
      />
      {children}
    </Screen>
  );
}
