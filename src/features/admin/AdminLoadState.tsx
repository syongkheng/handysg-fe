import { AppText, Button } from "@/components";
import { Notice } from "@/features/auth/Notice";
import type { AdminFailure } from "./useAdminData";

/** What an admin page shows instead of, or above, what it loads: loading, gone, refused or failed. */
export function AdminLoadState({ what, loaded, failure, reload }: { what: string; loaded: boolean; failure: AdminFailure | undefined; reload: () => void }) {
  if (failure?.kind === "notFound") return <Notice title="Not found">{`This ${what} doesn’t exist, or it has been removed.`}</Notice>;
  if (failure?.kind === "refused") return <Notice title={`Couldn’t load the ${what}`}>{failure.message}</Notice>;
  if (failure) {
    return (
      <>
        <Notice title={loaded ? `Couldn’t refresh the ${what}` : `Couldn’t load the ${what}`}>{failure.message}</Notice>
        <Button label="Try again" variant="secondary" onPress={reload} />
      </>
    );
  }
  return loaded ? null : <AppText tone="textMuted">{`Loading the ${what}…`}</AppText>;
}
