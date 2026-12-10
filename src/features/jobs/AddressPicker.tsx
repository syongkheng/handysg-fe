import { useRouter } from "expo-router";
import { View } from "react-native";
import type { SavedAddress } from "@/api/auth";
import { EditPencil, TextLink } from "@/components";
import { OptionCard } from "@/features/account/OptionCard";
import { AddressChip } from "@/features/home/AddressChip";
import { useT } from "@/i18n";
import { space } from "@/theme";
import { formatAddress } from "./jobFormat";

/**
 * Pick one of the customer's saved addresses (option cards, each with a pencil to edit it), or add
 * one. "Add" and the pencil open the address form as a modal; the screen should reload its addresses
 * on focus to show the change.
 */
export function AddressPicker({ addresses, selectedId, onSelect }: { addresses: SavedAddress[]; selectedId?: string; onSelect: (id: string) => void }) {
  const router = useRouter();
  const { t } = useT();
  if (addresses.length === 0) return <AddressChip onPress={() => router.push("/register/address")} />;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t("book.addressLabel")} style={{ gap: space[2] }}>
      {addresses.map((a) => (
        <OptionCard
          key={a.id}
          title={a.label}
          hint={formatAddress(a)}
          selected={selectedId === a.id}
          onPress={() => onSelect(a.id)}
          trailing={<EditPencil label={t("jobs.editField", { field: a.label })} dropped={space[1]} onPress={() => router.push({ pathname: "/register/address", params: { id: a.id } })} />}
        />
      ))}
      <TextLink label={t("book.addAnother")} icon="plus" spread onPress={() => router.push("/register/address")} />
    </View>
  );
}
