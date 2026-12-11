import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { favouritesApi } from "@/api/favourites";
import type { CustomerJob } from "@/api/jobs";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppText, Button } from "@/components";
import { Notice } from "@/features/auth/Notice";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { favouriteErrorMessage } from "./favouriteText";

interface Mine {
  isFavourite: boolean;
  favouriteId: string | null;
}

/**
 * On a completed job, under "Your handyman": save them as a favourite (or remove them), and book again with
 * them once saved. Only drawn when the server sent the favourites flags (`favouritesOn`). Saving and removing
 * show their result straight away but are undone, with a plain note, if the server says no; a 404 is only ever
 * "Not available right now". The button waits while a request is in flight, so a double tap can't send twice.
 */
export function FavouriteActions({ job, onBookAgain }: { job: CustomerJob; onBookAgain: (favouriteId: string) => void }) {
  const { t } = useT();
  const { getAccessToken } = useSessionActions();
  const name = job.handyman?.username ?? "";
  const fromServer: Mine = { isFavourite: job.isFavourite === true, favouriteId: job.favouriteId ?? null };
  const [mine, setMine] = useState<Mine>(fromServer);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ title: string; text: string }>();
  const busyRef = useRef(false);

  // A newer answer from the server (a refresh) wins, unless a request of ours is still on its way.
  useEffect(() => {
    if (!busyRef.current) setMine({ isFavourite: job.isFavourite === true, favouriteId: job.favouriteId ?? null });
  }, [job.isFavourite, job.favouriteId]);

  async function save() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(undefined);
    const before = mine;
    setMine({ isFavourite: true, favouriteId: null });
    try {
      const saved = await favouritesApi.save(job.id, getAccessToken());
      setMine({ isFavourite: true, favouriteId: saved.id });
    } catch (e) {
      setMine(before);
      setError({ title: t("favs.cantSave"), text: favouriteErrorMessage(e) });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function remove() {
    if (busyRef.current || !mine.favouriteId) return;
    busyRef.current = true;
    setBusy(true);
    setError(undefined);
    const before = mine;
    setMine({ isFavourite: false, favouriteId: null });
    try {
      await favouritesApi.remove(before.favouriteId!, getAccessToken());
    } catch (e) {
      // Already gone (404) is what we wanted; anything else puts it back.
      if (!(e instanceof ApiError && e.httpStatus === 404)) {
        setMine(before);
        setError({ title: t("favs.cantRemove"), text: favouriteErrorMessage(e) });
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space[3] }}>
      {mine.isFavourite ? (
        <>
          <AppText tone="textMuted">{t("favs.savedLine", { name })}</AppText>
          {mine.favouriteId ? <Button label={t("favs.bookAgainWith", { name })} onPress={() => onBookAgain(mine.favouriteId!)} disabled={busy} /> : null}
          <Button label={t("favs.removeFromFavs")} variant="secondary" accessibilityLabel={t("favs.removeA11y", { name })} onPress={() => void remove()} disabled={busy || !mine.favouriteId} />
        </>
      ) : (
        <>
          <AppText tone="textMuted">{t("favs.saveHelp", { name })}</AppText>
          <Button label={t("favs.save")} variant="secondary" accessibilityLabel={t("favs.saveA11y", { name })} onPress={() => void save()} disabled={busy} />
        </>
      )}
      {error ? <Notice title={error.title}>{error.text}</Notice> : null}
    </View>
  );
}
