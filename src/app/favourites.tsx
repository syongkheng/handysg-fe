import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { favouritesApi } from "@/api/favourites";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, EmptyState, Screen, SkeletonList } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { Notice } from "@/features/auth/Notice";
import { FavouriteRow } from "@/features/favourites/FavouriteRow";
import { favouriteErrorMessage } from "@/features/favourites/favouriteText";
import { useFavourites } from "@/features/favourites/useFavourites";
import { useT } from "@/i18n";
import { space } from "@/theme";

/**
 * Your favourite handymen (Profile > Favourites): the ones saved after a finished job, each with "Book again" and "Remove".
 * Reached only from Profile, which shows the row when the server has favourites on; with them off the page says so plainly.
 */
export default function FavouritesScreen() {
  const { t } = useT();
  return (
    <Screen header={<AppBar title={t("favs.title")} parent={t("nav.profile")} fallbackHref="/profile" />} gap={space[6]}>
      <SignedInOnly reason="see your favourites">
        <Favourites />
      </SignedInOnly>
    </Screen>
  );
}

function Favourites() {
  const { t } = useT();
  const router = useRouter();
  const { getAccessToken } = useSessionActions();
  const list = useFavourites();
  const [removing, setRemoving] = useState<string>();
  const [error, setError] = useState<string>();

  if (list.status === "loading") return <SkeletonList label={t("favs.loading")} count={3} />;
  if (list.status === "error") {
    return (
      <>
        <Notice title={t("favs.cantLoad")}>{list.message}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={list.reload} />
      </>
    );
  }
  if (list.items === null) return <AppText tone="textMuted">{t("favs.off")}</AppText>;
  const items = list.items;
  if (items.length === 0) {
    return (
      <EmptyState icon="star" title={t("favs.emptyTitle")}>
        {t("favs.emptyBody")}
      </EmptyState>
    );
  }

  async function remove(id: string) {
    if (removing) return;
    setRemoving(id);
    setError(undefined);
    try {
      await favouritesApi.remove(id, getAccessToken());
      list.replace(items.filter((f) => f.id !== id));
    } catch (e) {
      setError(favouriteErrorMessage(e));
    } finally {
      setRemoving(undefined);
    }
  }

  return (
    <>
      <View style={{ gap: space[1] }}>
        <AppText tone="textMuted">{t("favs.intro")}</AppText>
        <AppText variant="sm" tone="textMuted">
          {t("favs.intro2")}
        </AppText>
      </View>
      {list.refreshError ? (
        <Notice title={t("favs.cantLoad")}>{list.refreshError}</Notice>
      ) : null}
      {error ? <Notice title={t("favs.cantRemove")}>{error}</Notice> : null}
      <View style={{ gap: space[3] }}>
        {items.map((f) => (
          <FavouriteRow
            key={f.id}
            favourite={f}
            busy={removing === f.id}
            // One removal at a time: while one is on its way every row waits, so the list can't change under a second tap.
            locked={removing !== undefined}
            onBook={(trade) => router.push({ pathname: "/book/[trade]", params: { trade: trade.toLowerCase(), favourite: f.id } })}
            onRemove={() => void remove(f.id)}
          />
        ))}
      </View>
    </>
  );
}
