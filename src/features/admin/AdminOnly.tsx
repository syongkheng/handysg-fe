import { Fragment, type ReactNode } from "react";
import { useSession } from "@/auth/SessionProvider";
import { AppText } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";

/**
 * Every admin page guards itself with this, so a deep link is safe: guests are asked to log in and
 * other accounts are told why there's nothing here. Neither mounts the children, so neither makes a
 * request. Children are remounted for each admin: nothing loaded for one account survives into
 * another. This only decides what the UI shows; the API checks every request.
 */
export function AdminOnly({ children }: { children: ReactNode }) {
  const session = useSession();
  return (
    <SignedInOnly reason="review handyman applications">
      {session.status !== "signedIn" ? null : session.user.type === "ADMIN" ? (
        <Fragment key={session.user.publicId}>{children}</Fragment>
      ) : (
        <AppText tone="textMuted">Only admin accounts can review applications.</AppText>
      )}
    </SignedInOnly>
  );
}
