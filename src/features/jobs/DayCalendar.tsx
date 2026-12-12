import { useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { AppText, Icon } from "@/components";
import { publicHoliday } from "@/features/booking/holidays";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { dayLabel } from "./jobFormat";

/** Longer than this many bookable days, the day row becomes a month calendar. */
export const CALENDAR_FROM_DAYS = 8;

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const monthOf = (date: string) => ({
  y: Number(date.slice(0, 4)),
  m: Number(date.slice(5, 7)) - 1,
});
const addDays = (date: string, n: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

/**
 * A month view of the days the server allows. Only days in `days` can be chosen: every other day (past,
 * too far ahead, or with no window left) stays visible but greyed and can't be pressed. Cells are at
 * least 44px and grow with large text. Months you can't reach are not offered. On the web the arrow
 * keys move the choice a day (left, right) or a week (up, down) to the nearest allowed day.
 */
export function DayCalendar({
  days,
  value,
  onSelect,
  label,
}: {
  days: string[];
  value?: string;
  onSelect: (date: string) => void;
  label: string;
}) {
  const { color } = useTheme();
  const { t } = useT();
  const first = days[0];
  const last = days[days.length - 1];
  const [shown, setShown] = useState(() =>
    monthOf(value && days.includes(value) ? value : first),
  );
  const allowed = new Set(days);
  const firstMonth = monthOf(first);
  const lastMonth = monthOf(last);
  const index = (x: { y: number; m: number }) => x.y * 12 + x.m;
  const canPrev = index(shown) > index(firstMonth);
  const canNext = index(shown) < index(lastMonth);
  const step = (n: number) =>
    setShown((s) => {
      const i = index(s) + n;
      return { y: Math.floor(i / 12), m: i % 12 };
    });

  const lead = new Date(Date.UTC(shown.y, shown.m, 1)).getUTCDay();
  const count = new Date(Date.UTC(shown.y, shown.m + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [
    ...Array(lead).fill(null),
    ...Array.from({ length: count }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, r) =>
    cells.slice(r * 7, r * 7 + 7),
  );

  // Arrow keys (web): move to the nearest allowed day in that direction; follow it to its month.
  const onKey = (key: string) => {
    const delta =
      key === "ArrowLeft"
        ? -1
        : key === "ArrowRight"
          ? 1
          : key === "ArrowUp"
            ? -7
            : key === "ArrowDown"
              ? 7
              : 0;
    if (!delta || !value) return false;
    let next = addDays(value, delta);
    while (next >= first && next <= last && !allowed.has(next))
      next = addDays(next, Math.sign(delta));
    if (!allowed.has(next)) return true;
    onSelect(next);
    setShown(monthOf(next));
    return true;
  };
  const keys =
    Platform.OS === "web"
      ? {
          // react-native-web hands over the DOM event; RN's own type for it has no `key`.
          onKeyDown: (event: unknown) => {
            const e = event as { key: string; preventDefault: () => void };
            if (onKey(e.key)) e.preventDefault();
          },
        }
      : {};

  const weekday = (i: number) =>
    t(`job.date.weekday.${i}` as "job.date.weekday.0");
  const monthName = t(`job.date.month.${shown.m + 1}` as "job.date.month.1");

  return (
    <View
      style={{ gap: space[2] }}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      {...keys}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <NavButton
          icon="chevronLeft"
          label={t("book.prevMonth")}
          disabled={!canPrev}
          onPress={() => step(-1)}
        />
        <AppText
          weight={600}
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
        >
          {t("book.monthYear", { month: monthName, year: String(shown.y) })}
        </AppText>
        <NavButton
          icon="chevronRight"
          label={t("book.nextMonth")}
          disabled={!canNext}
          onPress={() => step(1)}
        />
      </View>
      <View
        style={{ flexDirection: "row" }}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {Array.from({ length: 7 }, (_, i) => (
          <View key={i} style={{ flex: 1, alignItems: "center" }}>
            <AppText variant="xs" tone="textMuted">
              {weekday(i)}
            </AppText>
          </View>
        ))}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: "row", gap: space[1] }}>
          {row.map((d, c) => {
            if (d === null) return <View key={c} style={{ flex: 1 }} />;
            const date = iso(shown.y, shown.m, d);
            const open = allowed.has(date);
            const selected = open && date === value;
            const holiday = publicHoliday(date);
            const name = `${dayLabel(date)}${holiday ? `, ${t("book.publicHoliday")}` : ""}`;
            return (
              <View key={c} style={{ flex: 1 }}>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected, disabled: !open }}
                  aria-checked={selected}
                  accessibilityLabel={
                    open ? name : `${name}. ${t("book.dayUnavailable")}`
                  }
                  disabled={!open}
                  onPress={() => onSelect(date)}
                  style={{
                    minHeight: size.tapTarget,
                    borderRadius: radius.md,
                    borderWidth: selected ? 2 : 1,
                    borderStyle: open ? "solid" : "dashed",
                    borderColor: selected
                      ? color.primary
                      : open
                        ? color.border
                        : color.borderStrong,
                    backgroundColor: selected
                      ? color.primarySubtle
                      : open
                        ? color.surface
                        : color.surfaceMuted,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <AppText
                    variant="sm"
                    weight={selected ? 700 : 600}
                    tone={open ? "text" : "textMuted"}
                  >
                    {String(d)}
                  </AppText>
                  {holiday && open ? (
                    <View
                      style={{
                        width: space[1],
                        height: space[1],
                        borderRadius: radius.full,
                        backgroundColor: color.textMuted,
                      }}
                    />
                  ) : null}
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function NavButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: "chevronLeft" | "chevronRight";
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const { color } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        width: size.tapTarget,
        height: size.tapTarget,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon
        name={icon}
        size={size.iconMd}
        color={disabled ? color.textMuted : color.text}
      />
    </Pressable>
  );
}
