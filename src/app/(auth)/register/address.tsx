import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { ApiError } from "@/api/ApiError";
import { authApi, type AddressMatch, type SgAddress } from "@/api/auth";
import { useSession, useSessionActions } from "@/auth/SessionProvider";
import { AppBar, AppText, Button, Checkbox, Screen, TextField, TextLink } from "@/components";
import { DeleteAddress } from "@/features/address/DeleteAddress";
import { authErrorMessage } from "@/features/auth/authErrors";
import { Notice } from "@/features/auth/Notice";
import { FLOOR_PATTERN, POSTAL_CODE_PATTERN, UNIT_PATTERN } from "@/features/auth/passwordRules";
import { registerStep } from "@/features/auth/RegisterDraft";
import { StepHeader } from "@/features/auth/StepHeader";
import { useCloseAuthFlow } from "@/features/auth/useCloseAuthFlow";
import { usePostalLookup } from "@/features/auth/usePostalLookup";
import { t as tg, useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";

type Field = "postalCode" | "line1" | "line2" | "floor" | "unit";

type AddressForm = Required<Omit<SgAddress, "line2" | "floor" | "unit">> & { line2: string; floor: string; unit: string; landed: boolean };
const EMPTY: AddressForm = { postalCode: "", line1: "", line2: "", floor: "", unit: "", landed: false };

/**
 * Sign-up step 5 of 5 (the user is already signed in, email verified): the service address, in
 * Singapore's structured format. Typing the 6-digit postal code fills in the street (in capitals)
 * and building from OneMap, both editable. Floor and unit (#05-123) are required for a flat and
 * optional for landed property.
 * Optional: "I’ll add my address later" closes the flow, since the account already works; the
 * address is asked for again when it's needed (Home's address chip, booking).
 */
export default function RegisterAddressStep() {
  const { color } = useTheme();
  const { t } = useT();
  const close = useCloseAuthFlow();
  const { getAccessToken } = useSessionActions();
  const signedIn = useSession().status === "signedIn";
  const params = useLocalSearchParams<{ flow?: string; id?: string }>();
  const fromRegister = params.flow === "register";
  // Editing a saved address (from Your addresses): ?id=<public id>. The form is filled in once it loads.
  const editId = params.id;
  const [a, setA] = useState<AddressForm>(EMPTY);
  const [label, setLabel] = useState(() => tg("account.form.home"));
  const [loadState, setLoadState] = useState<"ready" | "loading" | "missing" | "error">(editId ? "loading" : "ready");
  const [savedPostal, setSavedPostal] = useState<string>();
  const [savedLabel, setSavedLabel] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<{ field?: Field; message: string }>();
  const lookup = usePostalLookup(a.postalCode);
  const filledFor = useRef<string | null>(null);

  const set = (patch: Partial<AddressForm>) => {
    setA((prev) => ({ ...prev, ...patch }));
    setServerError(undefined);
  };

  useEffect(() => {
    // Opened straight onto this page (a link, or a web refresh), the saved session may still be
    // restoring: wait until signed in, so the request carries the access token.
    if (!editId || !signedIn) return;
    let live = true;
    authApi
      .listAddresses(getAccessToken())
      .then((list) => {
        if (!live) return;
        const saved = list.find((x) => x.id === editId);
        if (!saved) return setLoadState("missing");
        // The saved postal code counts as already looked up, so OneMap doesn't overwrite line 1.
        filledFor.current = saved.postalCode;
        setA({
          postalCode: saved.postalCode,
          line1: saved.line1,
          line2: saved.line2 ?? "",
          floor: saved.floor ?? "",
          unit: saved.unit ?? "",
          landed: saved.landed ?? !(saved.floor && saved.unit),
        });
        setLabel(saved.label);
        setSavedLabel(saved.label);
        setSavedPostal(saved.postalCode);
        setLoadState("ready");
      })
      // 404-style "not yours / gone" is handled above; anything else (offline, server error) is a load failure.
      .catch(() => live && setLoadState("error"));
    return () => {
      live = false;
    };
  }, [editId, signedIn, getAccessToken]);

  // One match: fill line 1 (and the building into line 2 if it's empty), once per postal code.
  const matches = lookup.status === "done" ? lookup.result.matches : [];
  useEffect(() => {
    if (lookup.status !== "done" || matches.length !== 1 || filledFor.current === a.postalCode) return;
    filledFor.current = a.postalCode;
    choose(matches[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookup]);

  function choose(m: AddressMatch) {
    filledFor.current = a.postalCode;
    setA((prev) => ({ ...prev, line1: m.line1.toUpperCase(), line2: prev.line2 || m.building || "" }));
  }

  const errors = validate(a);
  const shown = (f: Field) => (serverError?.field === f ? serverError.message : tried ? errors[f] : undefined);

  async function onSubmit() {
    setTried(true);
    if (Object.keys(errors).length > 0) return;
    const address: SgAddress = { postalCode: a.postalCode, line1: a.line1.trim().toUpperCase(), landed: a.landed };
    if (a.line2?.trim()) address.line2 = a.line2.trim();
    if (a.floor.trim() && a.unit.trim()) {
      address.floor = a.floor.trim();
      address.unit = a.unit.trim();
    }
    setBusy(true);
    setServerError(undefined);
    try {
      const name = label.trim() || t("account.form.home");
      if (editId) await authApi.updateAddress(editId, address, name, getAccessToken());
      else await authApi.addAddress(address, getAccessToken(), name);
      close();
    } catch (e) {
      if (e instanceof ApiError && e.fieldName?.startsWith("address.")) {
        setServerError({ field: e.fieldName.slice("address.".length) as Field, message: t("account.form.checkField") });
      } else {
        setServerError({ message: authErrorMessage(e) });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen keyboardInsets
      header={
        <AppBar
          title={editId ? t("account.form.edit") : fromRegister ? t("common.createAccount") : t("account.addr.add")}
          action="close"
          onBack={close}
          step={fromRegister ? registerStep("Address") : undefined}
        />
      }
      gap={space[6]}
    >
      {/* Signed in already: no swiping back to the code or email steps. */}
      <Stack.Screen options={{ gestureEnabled: false }} />
      {fromRegister ? (
        <Notice tone="success" title={t("account.form.emailVerified")}>
          {t("account.form.accountReady")}
        </Notice>
      ) : null}
      {editId ? (
        <StepHeader icon="pin" title={t("account.form.editThis")}>
          {t("account.form.editBody")}
        </StepHeader>
      ) : (
        <StepHeader icon="pin" title={t("account.form.where")}>
          {t("account.form.whereBody")}
        </StepHeader>
      )}

      {loadState === "loading" ? <AppText tone="textMuted">{t("account.form.loading")}</AppText> : null}
      {loadState === "missing" ? <Notice title={t("account.form.notFound")}>{t("account.form.notFoundBody")}</Notice> : null}
      {loadState === "error" ? <Notice title={t("account.form.cantLoad")}>{t("account.form.cantLoadBody")}</Notice> : null}

      {loadState === "ready" ? (
        <View style={{ gap: space[4] }}>
          <TextField
            label={t("account.form.name")}
            placeholder={t("account.form.namePh")}
            value={label}
            onChangeText={setLabel}
            maxLength={40}
            helper={t("account.form.nameHelp")}
          />

          <TextField
            label={t("account.form.postal")}
            value={a.postalCode}
            onChangeText={(text) => set({ postalCode: text.replace(/\D/g, "").slice(0, 6) })}
            keyboardType="number-pad"
            autoComplete="postal-code"
            textContentType="postalCode"
            maxLength={6}
            error={shown("postalCode")}
            helper={a.postalCode === savedPostal ? t("account.form.postalSaved") : lookupHelper(lookup, matches.length)}
            autoFocus={!a.postalCode}
          />

          {matches.length > 1 ? (
            <View accessibilityRole="radiogroup" accessibilityLabel={t("account.form.matching")} style={{ gap: space[2] }}>
              {matches.map((m) => {
                const selected = a.line1 === m.line1.toUpperCase() && (!m.building || a.line2 === m.building);
                return (
                  <Pressable
                    key={`${m.line1}|${m.building ?? ""}`}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    aria-checked={selected}
                    onPress={() => choose(m)}
                    style={{
                      minHeight: size.tapTarget,
                      padding: space[3],
                      borderRadius: radius.md,
                      borderWidth: selected ? 2 : 1,
                      borderColor: selected ? color.primary : color.border,
                      backgroundColor: selected ? color.primarySubtle : color.surface,
                    }}
                  >
                    <AppText weight={600}>{m.line1}</AppText>
                    {m.building ? (
                      <AppText variant="xs" tone="textMuted">
                        {m.building}
                      </AppText>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          <TextField
            label={t("account.form.line1")}
            placeholder={t("account.form.line1Ph")}
            value={a.line1}
            onChangeText={(text) => set({ line1: text.toUpperCase() })}
            autoCapitalize="characters"
            autoComplete="street-address"
            textContentType="streetAddressLine1"
            maxLength={100}
            error={shown("line1")}
          />

          <TextField
            label={t("account.form.line2")}
            placeholder={t("account.form.line2Ph")}
            value={a.line2}
            onChangeText={(text) => set({ line2: text })}
            textContentType="streetAddressLine2"
            maxLength={100}
            error={shown("line2")}
          />

          <Checkbox label={t("account.form.landed")} checked={a.landed} onChange={(landed) => set({ landed })} />

          <View style={{ gap: space[1] }}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space[2] }}>
              <View style={{ flex: 1 }}>
                <TextField
                  label={a.landed ? t("account.form.floorOpt") : t("account.form.floor")}
                  placeholder="05"
                  value={a.floor}
                  onChangeText={(text) =>
                    set({
                      floor: text
                        .toUpperCase()
                        .replace(/[^0-9B]/g, "")
                        .slice(0, 3),
                    })
                  }
                  autoCapitalize="characters"
                  maxLength={3}
                  error={shown("floor")}
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  label={a.landed ? t("account.form.unitOpt") : t("account.form.unit")}
                  placeholder="123"
                  value={a.unit}
                  onChangeText={(text) =>
                    set({
                      unit: text
                        .toUpperCase()
                        .replace(/[^0-9A-Z]/g, "")
                        .slice(0, 6),
                    })
                  }
                  autoCapitalize="characters"
                  maxLength={6}
                  error={shown("unit")}
                />
              </View>
            </View>
            <AppText variant="xs" tone="textMuted">
              {a.floor && a.unit
              ? t("account.form.shownAs", { floor: padFloor(a.floor), unit: a.unit })
              : a.landed
                ? t("account.form.landedHint")
                : t("account.form.flatHint")}
            </AppText>
          </View>

        </View>
      ) : null}

      <Notice tone="info" title={t("account.addr.whoSees")}>
        {t("account.addr.whoSeesBody")}
      </Notice>

      {serverError && !serverError.field ? <Notice title={t("account.form.cantSave")}>{serverError.message}</Notice> : null}
      <View style={{ gap: space[2] }}>
        <Button
          label={editId ? t("account.form.saveChanges") : fromRegister ? t("account.form.saveFinish") : t("account.form.save")}
          onPress={onSubmit}
          loading={busy}
          disabled={loadState !== "ready"}
        />
        {editId && loadState === "ready" ? <DeleteAddress id={editId} label={savedLabel} disabled={busy} onDeleted={close} /> : null}
        {/* Optional: the account already works. Home's "Add your address" chip asks again later. */}
        {editId ? null : (
          <View style={{ alignItems: "center" }}>
            <TextLink label={t("account.form.later")} onPress={close} disabled={busy} />
          </View>
        )}
      </View>
    </Screen>
  );
}

const padFloor = (f: string) => (/^\d$/.test(f) ? `0${f}` : f);

function validate(a: {
  postalCode: string;
  line1: string;
  floor?: string;
  unit?: string;
  landed: boolean;
}): Partial<Record<Field, string>> {
  const e: Partial<Record<Field, string>> = {};
  if (!POSTAL_CODE_PATTERN.test(a.postalCode)) e.postalCode = tg("account.form.errPostal");
  if (!a.line1.trim()) e.line1 = tg("account.form.errLine1");
  // A flat needs both. Landed property may leave both out, but if one is filled in, so must the other.
  if (!a.landed || a.floor || a.unit) {
    if (!a.floor || !FLOOR_PATTERN.test(a.floor)) e.floor = tg("account.form.errFloor");
    if (!a.unit || !UNIT_PATTERN.test(a.unit)) e.unit = tg("account.form.errUnit");
  }
  return e;
}

function lookupHelper(lookup: ReturnType<typeof usePostalLookup>, count: number): string | undefined {
  switch (lookup.status) {
    case "loading":
      return tg("account.form.looking");
    case "error":
      return tg("account.form.lookErr");
    case "done":
      if (!lookup.result.available) return tg("account.form.lookOff");
      if (count === 0) return tg("account.form.lookNone");
      return count === 1 ? tg("account.form.lookOne") : tg("account.form.lookMany");
    default:
      return tg("account.form.lookIdle");
  }
}
