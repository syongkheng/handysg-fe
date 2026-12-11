import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { authApi, type SavedAddress } from "@/api/auth";
import { useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, EditPencil, Icon, Screen, StatusPill } from "@/components";
import { SignedInOnly } from "@/features/account/SignedInOnly";
import { useAddresses } from "@/features/address/useAddresses";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { StepHeader } from "@/features/auth/StepHeader";
import { formatAddress } from "@/features/jobs/jobFormat";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";

/**
 * Your addresses: every saved service address, default first. Tap one to make it the default (the
 * one Home shows and booking preselects); "Add a new address" opens the address form, and the new
 * address appears here when it closes. Opened from Home's address chip and from Profile.
 */
export default function AddressesScreen() {
  const { t } = useT();
  return (
    <Screen header={<AppBar title={t("account.addr.title")} fallbackHref="/" />} gap={space[6]}>
      <SignedInOnly reason="manage your addresses">
        <Addresses />
      </SignedInOnly>
    </Screen>
  );
}

function Addresses() {
  const router = useRouter();
  const { getAccessToken } = useSessionActions();
  const { t } = useT();
  const list = useAddresses();
  const [saving, setSaving] = useState<string>();
  const [error, setError] = useState<string>();
  const add = () => router.push("/register/address");

  async function makeDefault(a: SavedAddress) {
    if (a.isDefault || saving) return;
    setSaving(a.id);
    setError(undefined);
    try {
      list.replace(await authApi.setDefaultAddress(a.id, getAccessToken()));
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setSaving(undefined);
    }
  }

  if (list.status === "loading") return <AppText tone="textMuted">{t("account.addr.loading")}</AppText>;
  if (list.status === "error") {
    return (
      <>
        <Notice title={t("account.addr.cantLoad")}>{list.message}</Notice>
        <Button label={t("common.tryAgain")} variant="secondary" onPress={list.reload} />
      </>
    );
  }

  if (list.addresses.length === 0) {
    return (
      <>
        <StepHeader icon="pin" title={t("account.addr.none")}>
          {t("account.addr.noneBody")}
        </StepHeader>
        <Notice tone="info" title={t("account.addr.whoSees")}>
          {t("account.addr.whoSeesBody")}
        </Notice>
        <Button label={t("account.addr.add")} onPress={add} />
      </>
    );
  }

  return (
    <>
      <View style={{ gap: space[2] }}>
        <AppText tone="textMuted">{t("account.addr.intro")}</AppText>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("account.addr.defaultGroup")} style={{ gap: space[3] }}>
        {list.addresses.map((a) => (
          <AddressCard
            key={a.id}
            address={a}
            busy={saving === a.id}
            onPress={() => makeDefault(a)}
            onEdit={() => router.push({ pathname: "/register/address", params: { id: a.id } })}
          />
        ))}
      </View>
      {error ? <Notice title={t("account.addr.cantChangeDefault")}>{error}</Notice> : null}
      <Button label={t("account.addr.addNew")} variant="secondary" onPress={add} />
    </>
  );
}

/**
 * A saved address: pin, label with a "Default" pill, the address lines, and a pencil (top right) that
 * opens it for editing. Tapping the card makes it the default; the default has a primary border.
 */
function AddressCard({ address: a, busy, onPress, onEdit }: { address: SavedAddress; busy: boolean; onPress: () => void; onEdit: () => void }) {
  const { color } = useTheme();
  const { t } = useT();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: a.isDefault, busy }}
      aria-checked={a.isDefault}
      accessibilityLabel={t("account.addr.line", { label: a.label, address: formatAddress(a), suffix: a.isDefault ? `, ${t("account.addr.defaultSuffix")}` : "" })}
      accessibilityHint={a.isDefault ? undefined : t("account.addr.makesDefault")}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        gap: space[3],
        padding: a.isDefault ? space[4] - 1 : space[4],
        borderRadius: radius.lg,
        borderWidth: a.isDefault ? 2 : 1,
        borderColor: a.isDefault ? color.primary : color.border,
        backgroundColor: a.isDefault ? color.primarySubtle : pressed ? color.surfaceMuted : color.surface,
        opacity: busy ? 0.6 : 1,
      })}
    >
      <View
        style={{
          width: size.tapTarget,
          height: size.tapTarget,
          borderRadius: radius.md,
          backgroundColor: a.isDefault ? color.surface : color.primarySubtle,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name="pin" size={size.iconMd} color={color.link} />
      </View>
      <View style={{ flex: 1, gap: space[1] }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
          <AppText weight={600}>{a.label}</AppText>
          {a.isDefault ? <StatusPill label={t("account.addr.default")} tone="info" /> : null}
        </View>
        <AppText>{formatAddress(a)}</AppText>
        {a.line2 ? (
          <AppText variant="sm" tone="textMuted">
            {a.line2}
          </AppText>
        ) : null}
        <AppText variant="sm" tone="textMuted">{t("account.addr.sg", { postal: a.postalCode })}</AppText>
      </View>
      <EditPencil label={t("account.addr.edit", { label: a.label })} onPress={onEdit} dropped={space[1]} />
    </Pressable>
  );
}
