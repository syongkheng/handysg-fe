import { Pressable, ScrollView, View } from "react-native";
import type { JobOptions, JobUrgency, TimeSlot } from "@/api/jobs";
import { AppText, Card } from "@/components";
import { HOLIDAY_NOTE, publicHoliday } from "@/features/booking/holidays";
import { OptionCard } from "@/features/account/OptionCard";
import { radius, size, space, useTheme } from "@/theme";
import { dayChip, dayLabel, sgDate } from "./jobFormat";

export interface WhenValue {
  urgency: JobUrgency;
  /** SCHEDULED: "YYYY-MM-DD", one of options.dates. */
  date?: string;
  timeSlot?: TimeSlot;
}

/**
 * "When?": Urgent now, or Schedule for a day (from today up to the bookable limit, as a row of day
 * chips you can swipe) and a time window, each row under a small overline label. Time chips are
 * one line (and `fill` keeps them level if a label wraps); a window that's too soon today is disabled
 * (muted, dashed) and one line under the row explains why. Used when posting a job and when editing one.
 */
export function WhenPicker({
  options,
  value,
  onChange,
  tradeName,
  error,
  framed = true,
  scheduledOnly = false,
}: {
  options: Pick<JobOptions, "dates" | "timeSlots"> & Partial<Pick<JobOptions, "urgentExpiryHours" | "sameDayLeadMinutes">>;
  value: WhenValue;
  onChange: (value: WhenValue) => void;
  /** "plumber", for the urgent note. */
  tradeName: string;
  error?: string;
  /**
   * Put the day and time rows on their own card, so they read as part of "Schedule" and apart from
   * what follows. Off when the picker already sits inside a card (editing a job).
   */
  framed?: boolean;
  /** Just the day and time rows: there's no "Urgent" to choose (proposing a new time). */
  scheduledOnly?: boolean;
}) {
  const day = options.dates.find((d) => d.date === value.date);
  const lastDay = options.dates.at(-1);
  const { urgentExpiryHours: hours, sameDayLeadMinutes: lead } = options;
  const tooSoon = lead ? `Starts at least ${lead} minutes from now` : "Too soon to book today";
  const dayHoliday = day ? publicHoliday(day.date) : undefined;

  return (
    <View style={{ gap: space[3] }}>
      {scheduledOnly ? null : (
        <View accessibilityRole="radiogroup" accessibilityLabel="When" style={{ flexDirection: "row", gap: space[3] }}>
          <View style={{ flex: 1 }}>
            <OptionCard title="Urgent · now" hint="Sent to nearby handymen now" selected={value.urgency === "URGENT"} onPress={() => onChange({ urgency: "URGENT" })} fill />
          </View>
          <View style={{ flex: 1 }}>
            <OptionCard
              title="Schedule"
              hint={lastDay ? `Up to ${dayLabel(lastDay.date)}` : "Pick a day"}
              selected={value.urgency === "SCHEDULED"}
              fill
              onPress={() => onChange({ urgency: "SCHEDULED", date: value.date ?? options.dates[0]?.date, timeSlot: value.timeSlot })}
            />
          </View>
        </View>
      )}

      {value.urgency === "SCHEDULED" ? (
        <Frame framed={framed}>
          <View style={{ gap: space[2] }}>
            <AppText variant="xs" overline tone="textMuted">
              Day
            </AppText>
            {/* Framed: the row scrolls right to the card's edges (it isn't cut at the card's padding). */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              accessibilityRole="radiogroup"
              accessibilityLabel="Day"
              style={framed ? { marginHorizontal: -space[4] } : undefined}
              contentContainerStyle={framed ? { paddingHorizontal: space[4] } : undefined}
            >
              <View style={{ flexDirection: "row", gap: space[2] }}>
                {options.dates.map((d) => {
                  const chip = dayChip(d.date);
                  const selected = d.date === value.date;
                  return (
                    <ChoiceChip
                      key={d.date}
                      label={chip.weekday}
                      sublabel={chip.day}
                      note={publicHoliday(d.date) ? "Holiday" : undefined}
                      selected={selected}
                      accessibilityLabel={`${dayLabel(d.date)}${chip.weekday === "Today" || chip.weekday === "Tomorrow" ? `, ${chip.day}` : ""}${publicHoliday(d.date) ? ", public holiday" : ""}`}
                      // Keep the window if it's open on the new day too.
                      onPress={() => onChange({ urgency: "SCHEDULED", date: d.date, timeSlot: value.timeSlot && d.timeSlots.includes(value.timeSlot) ? value.timeSlot : undefined })}
                      minWidth={size.tapTarget * 2}
                    />
                  );
                })}
              </View>
            </ScrollView>
          </View>

          <View style={{ gap: space[2] }}>
            <AppText variant="xs" overline tone="textMuted">
              Time
            </AppText>
            <View accessibilityRole="radiogroup" accessibilityLabel="Time" style={{ flexDirection: "row", gap: space[2] }}>
              {options.timeSlots.map((s) => {
                const open = !!day?.timeSlots.includes(s.id);
                return (
                  <View key={s.id} style={{ flex: 1 }}>
                    <ChoiceChip
                      label={s.label}
                      accessibilityLabel={open ? s.label : `${s.label}. ${tooSoon}`}
                      selected={open && value.timeSlot === s.id}
                      disabled={!open}
                      fill
                      onPress={() => onChange({ ...value, urgency: "SCHEDULED", timeSlot: s.id })}
                    />
                  </View>
                );
              })}
            </View>
            {error ? (
              <AppText variant="xs" tone="danger" accessibilityLiveRegion="polite">
                {error}
              </AppText>
            ) : day && day.timeSlots.length < options.timeSlots.length ? (
              <AppText variant="xs" tone="textMuted">
                {`${lead ? `Greyed-out times can’t be picked: each starts at least ${lead} minutes from now.` : "Times starting soon can’t be booked for today."}${scheduledOnly ? "" : " Need someone now? Choose Urgent."}`}
              </AppText>
            ) : null}
            {dayHoliday ? (
              <AppText variant="xs" tone="textMuted">
                {HOLIDAY_NOTE}
              </AppText>
            ) : null}
          </View>
        </Frame>
      ) : (
        <View style={{ gap: space[1] }}>
          <AppText variant="xs" tone="textMuted">
            {`Urgent: sent to nearby handymen now. ${
              hours ? `Cancelled automatically if no one accepts within ${hours === 1 ? "1 hour" : `${hours} hours`}.` : "Cancelled automatically if no one accepts in time."
            }`}
          </AppText>
          <AppText variant="xs" tone="textMuted">{`Any approved ${tradeName} can accept it right away.`}</AppText>
          {publicHoliday(sgDate(0)) ? (
            <AppText variant="xs" tone="textMuted">
              {HOLIDAY_NOTE}
            </AppText>
          ) : null}
        </View>
      )}
    </View>
  );
}

/** The day and time rows' container: a Card when framed, otherwise a plain stack. */
function Frame({ framed, children }: { framed: boolean; children: React.ReactNode }) {
  return framed ? <Card style={{ gap: space[4] }}>{children}</Card> : <View style={{ gap: space[4] }}>{children}</View>;
}

/**
 * A day or time-window chip: selected = 2px primary border on primary-subtle (like the option card).
 * Disabled chips are muted with a dashed border and can't be pressed.
 */
function ChoiceChip({
  label,
  sublabel,
  note,
  selected,
  disabled = false,
  onPress,
  accessibilityLabel,
  minWidth,
  fill = false,
}: {
  label: string;
  sublabel?: string;
  /** A third, quiet line (a public holiday). */
  note?: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  minWidth?: number;
  /** Grow to the parent's height (time chips in a row), so they match if a label wraps. */
  fill?: boolean;
}) {
  const { color } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      aria-checked={selected}
      accessibilityLabel={accessibilityLabel ?? (sublabel ? `${label}, ${sublabel}` : label)}
      disabled={disabled}
      onPress={onPress}
      style={{
        minWidth,
        flexGrow: fill ? 1 : undefined,
        minHeight: size.tapTarget,
        paddingVertical: space[2],
        paddingHorizontal: space[2],
        borderRadius: radius.md,
        borderWidth: selected ? 2 : 1,
        borderStyle: disabled ? "dashed" : "solid",
        borderColor: selected ? color.primary : disabled ? color.borderStrong : color.border,
        backgroundColor: selected ? color.primarySubtle : disabled ? color.surfaceMuted : color.surface,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <AppText variant="sm" weight={600} tone={disabled ? "textMuted" : "text"} style={{ textAlign: "center" }}>
        {label}
      </AppText>
      {sublabel ? (
        <AppText variant="xs" tone="textMuted" style={{ textAlign: "center" }}>
          {sublabel}
        </AppText>
      ) : null}
      {note ? (
        <AppText variant="xs" weight={600} tone="textMuted" style={{ textAlign: "center" }}>
          {note}
        </AppText>
      ) : null}
    </Pressable>
  );
}
