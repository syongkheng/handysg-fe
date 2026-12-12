import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";
import { AppText, Icon } from "@/components";
import { publicHoliday } from "@/features/booking/holidays";
import { useT } from "@/i18n";
import { radius, size, space, useTheme } from "@/theme";
import { dayLabel } from "./jobFormat";

/** Longer than this many bookable days, the day row becomes a month calendar. */
export const CALENDAR_FROM_DAYS = 8;

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const monthOf = (date: string) => ({ y: Number(date.slice(0, 4)), m: Number(date.slice(5, 7)) - 1 });
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/**
 * The grid's size for `available` px of width: seven cells never narrower than a tap target (44px), so
 * the visible tap area is always at least 44 x 44. When 7 such cells don't fit (a 320px phone inside
 * card padding) the grid is wider than the space and scrolls sideways instead of squeezing the cells.
 */
export function gridMetrics(available: number): { cell: number; gap: number; width: number; scrolls: boolean } {
  const gap = space[1];
  const cell = Math.max(size.tapTarget, Math.floor((available - 6 * gap) / 7));
  const width = cell * 7 + gap * 6;
  return { cell, gap, width, scrolls: width > available };
}

/**
 * A month view of the days the server allows. Only days in `days` can be chosen: every other day (past,
 * too far ahead, or with no window left) stays visible but greyed and can't be pressed. Cells are at
 * least 44px wide and tall, and grow with large text. Months you can't reach are not offered. On the
 * web only one cell is in the tab order (the chosen day, else the first open one); the arrow keys move
 * focus and choice a day (left, right) or a week (up, down) to the nearest allowed day, Home and End to
 * the first and last open day of the month.
 */
export function DayCalendar({ days, value, onSelect, label }: { days: string[]; value?: string; onSelect: (date: string) => void; label: string }) {
  const { color } = useTheme();
  const { t } = useT();
  const first = days[0];
  const last = days[days.length - 1];
  const [shown, setShown] = useState(() => monthOf(value && days.includes(value) ? value : first));
  const [avail, setAvail] = useState<number>();
  const refs = useRef<Record<string, { focus?: () => void } | null>>({});
  const [focusWanted, setFocusWanted] = useState<string>();
  const web = Platform.OS === "web";
  const allowed = new Set(days);
  const index = (x: { y: number; m: number }) => x.y * 12 + x.m;
  const canPrev = index(shown) > index(monthOf(first));
  const canNext = index(shown) < index(monthOf(last));
  const step = (n: number) =>
    setShown((s) => {
      const i = index(s) + n;
      return { y: Math.floor(i / 12), m: i % 12 };
    });

  useEffect(() => {
    if (focusWanted) refs.current[focusWanted]?.focus?.();
  }, [focusWanted, shown]);

  const lead = new Date(Date.UTC(shown.y, shown.m, 1)).getUTCDay();
  const count = new Date(Date.UTC(shown.y, shown.m + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));
  const openThisMonth = days.filter((d) => d.startsWith(`${shown.y}-${pad(shown.m + 1)}`));
  // The one cell in the tab order: the chosen day if it is on this page, else the first open day here.
  const tabbable = value && openThisMonth.includes(value) ? value : openThisMonth[0];

  const move = (to: string) => {
    onSelect(to);
    setShown(monthOf(to));
    setFocusWanted(to);
  };
  const onKey = (key: string) => {
    if (key === "Home" || key === "End") {
      const to = key === "Home" ? openThisMonth[0] : openThisMonth[openThisMonth.length - 1];
      if (to) move(to);
      return true;
    }
    const delta = key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : key === "ArrowUp" ? -7 : key === "ArrowDown" ? 7 : 0;
    if (!delta || !value) return false;
    let next = addDays(value, delta);
    while (next >= first && next <= last && !allowed.has(next)) next = addDays(next, Math.sign(delta));
    if (allowed.has(next)) move(next);
    return true;
  };
  const keys = web
    ? {
        // react-native-web hands over the DOM event; RN's own type for it has no `key`.
        onKeyDown: (event: unknown) => {
          const e = event as { key: string; preventDefault: () => void };
          if (onKey(e.key)) e.preventDefault();
        },
      }
    : {};

  const weekday = (i: number) => t(`job.date.weekday.${i}` as "job.date.weekday.0");
  const monthName = t(`job.date.month.${shown.m + 1}` as "job.date.month.1");
  const m = avail === undefined ? undefined : gridMetrics(avail);
  const cellStyle = m ? { width: m.cell } : { flex: 1 };

  const grid = (
    <View style={{ gap: space[1], width: m?.width }}>
      <View style={{ flexDirection: "row", gap: m?.gap ?? space[1] }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {Array.from({ length: 7 }, (_, i) => (
          <View key={i} style={{ ...cellStyle, alignItems: "center" }}>
            <AppText variant="xs" tone="textMuted">
              {weekday(i)}
            </AppText>
          </View>
        ))}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: "row", gap: m?.gap ?? space[1] }}>
          {row.map((d, c) => {
            if (d === null) return <View key={c} style={cellStyle} />;
            const date = iso(shown.y, shown.m, d);
            const open = allowed.has(date);
            const selected = open && date === value;
            const holiday = publicHoliday(date);
            const name = `${dayLabel(date)}${holiday ? `, ${t("book.publicHoliday")}` : ""}`;
            const web2 = web ? { tabIndex: date === tabbable ? (0 as const) : (-1 as const) } : {};
            return (
              <View key={c} style={cellStyle}>
                <Pressable
                  ref={(el) => {
                    refs.current[date] = el as unknown as { focus?: () => void } | null;
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected, disabled: !open }}
                  aria-checked={selected}
                  accessibilityLabel={open ? name : `${name}. ${t("book.dayUnavailable")}`}
                  disabled={!open}
                  onPress={() => {
                    onSelect(date);
                    setFocusWanted(undefined);
                  }}
                  {...web2}
                  style={{
                    minWidth: size.tapTarget,
                    minHeight: size.tapTarget,
                    borderRadius: radius.md,
                    borderWidth: selected ? 2 : 1,
                    borderStyle: open ? "solid" : "dashed",
                    borderColor: selected ? color.primary : open ? color.border : color.borderStrong,
                    backgroundColor: selected ? color.primarySubtle : open ? color.surface : color.surfaceMuted,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <AppText variant="sm" weight={selected ? 700 : 600} tone={open ? "text" : "textMuted"}>
                    {String(d)}
                  </AppText>
                  {holiday && open ? <View style={{ width: space[1], height: space[1], borderRadius: radius.full, backgroundColor: color.textMuted }} /> : null}
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );

  return (
    <View style={{ gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel={label} {...keys}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <NavButton icon="chevronLeft" label={t("book.prevMonth")} disabled={!canPrev} onPress={() => step(-1)} />
        <AppText weight={600} accessibilityRole="header" accessibilityLiveRegion="polite">
          {t("book.monthYear", { month: monthName, year: String(shown.y) })}
        </AppText>
        <NavButton icon="chevronRight" label={t("book.nextMonth")} disabled={!canNext} onPress={() => step(1)} />
      </View>
      <View onLayout={(e) => setAvail(e.nativeEvent.layout.width)}>
        {m?.scrolls ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {grid}
          </ScrollView>
        ) : (
          grid
        )}
      </View>
    </View>
  );
}

function NavButton({ icon, label, disabled, onPress }: { icon: "chevronLeft" | "chevronRight"; label: string; disabled: boolean; onPress: () => void }) {
  const { color } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={{ width: size.tapTarget, height: size.tapTarget, alignItems: "center", justifyContent: "center" }}>
      <Icon name={icon} size={size.iconMd} color={disabled ? color.textMuted : color.text} />
    </Pressable>
  );
}
