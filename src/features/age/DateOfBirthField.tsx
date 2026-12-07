import { View } from "react-native";
import { AppText, TextField, type TextFieldProps } from "@/components";
import { space } from "@/theme";
import type { DateParts } from "./dateOfBirth";

const BIRTH = "Date of birth";

const FIELDS: readonly { part: keyof DateParts; label: string; placeholder: string; digits: number; flex: number; autoComplete: TextFieldProps["autoComplete"] }[] = [
  { part: "day", label: "Day", placeholder: "DD", digits: 2, flex: 1, autoComplete: "birthdate-day" },
  { part: "month", label: "Month", placeholder: "MM", digits: 2, flex: 1, autoComplete: "birthdate-month" },
  { part: "year", label: "Year", placeholder: "YYYY", digits: 4, flex: 1.5, autoComplete: "birthdate-year" },
];

/**
 * A date typed as numbers, day first: a date of birth, or with another `label` any date (a licence's
 * expiry), which then isn't offered the birth date autofill. One message for the whole date, under the row.
 */
export function DateOfBirthField({
  value,
  onChange,
  error,
  autoFocus = false,
  label = BIRTH,
  editable = true,
  onFocus,
  onBlur,
}: {
  value: DateParts;
  onChange: (value: DateParts) => void;
  error?: string;
  autoFocus?: boolean;
  label?: string;
  editable?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  return (
    <View accessibilityLabel={label} style={{ gap: space[2] }}>
      <AppText variant="sm" weight={600}>
        {label}
      </AppText>
      <View style={{ flexDirection: "row", gap: space[2] }}>
        {FIELDS.map((f, i) => (
          <View key={f.part} style={{ flex: f.flex, minWidth: 0 }}>
            <TextField
              label={f.label}
              placeholder={f.placeholder}
              value={value[f.part]}
              onChangeText={(t) => onChange({ ...value, [f.part]: t.replace(/\D/g, "").slice(0, f.digits) })}
              keyboardType="number-pad"
              inputMode="numeric"
              autoComplete={label === BIRTH ? f.autoComplete : "off"}
              editable={editable}
              onFocus={onFocus}
              onBlur={onBlur}
              maxLength={f.digits}
              accessibilityHint={error}
              autoFocus={autoFocus && i === 0}
            />
          </View>
        ))}
      </View>
      {error ? (
        <AppText variant="xs" tone="danger" accessibilityLiveRegion="polite" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
