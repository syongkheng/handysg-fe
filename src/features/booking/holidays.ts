import { t } from "@/i18n";

/**
 * Singapore public holidays, for a note in the booking day list ("fewer handymen, may take longer").
 *
 * Source: MOM's published list (https://www.mom.gov.sg/employment-practices/public-holidays), checked
 * 9 Dec 2026. Includes the Monday off-days MOM names for holidays that fall on a Sunday.
 * NEEDS A YEARLY REVIEW: add the next year's list each year, and re-check the dates MOM announces
 * late (Hari Raya, Deepavali). The list ends in 2027 and nothing else is guessed: bookings can now reach
 * `job.max_days_ahead` (90 days by default, up to 180), so from about Oct 2027 days in 2028 show NO holiday
 * note until 2028's list is added here. A missing year only means no note.
 */
const HOLIDAYS: Record<string, keyof typeof HOLIDAY_KEYS> = {
  "2026-12-25": "christmas",
  "2027-01-01": "newYear",
  "2027-02-06": "cny",
  "2027-02-07": "cny",
  "2027-02-08": "cnyLieu",
  "2027-03-10": "puasa",
  "2027-03-26": "goodFriday",
  "2027-05-01": "labour",
  "2027-05-17": "haji",
  "2027-05-20": "vesak",
  "2027-08-09": "national",
  "2027-10-28": "deepavali",
  "2027-12-25": "christmas",
};

/** The holiday's name for a Singapore date ("YYYY-MM-DD"), or undefined on an ordinary day. */
const HOLIDAY_KEYS = {
  christmas: "holiday.christmas", newYear: "holiday.newYear", cny: "holiday.cny", cnyLieu: "holiday.cnyLieu", puasa: "holiday.puasa",
  goodFriday: "holiday.goodFriday", labour: "holiday.labour", haji: "holiday.haji", vesak: "holiday.vesak", national: "holiday.national", deepavali: "holiday.deepavali",
} as const;

/** The holiday's name, in the language in use. */
export const publicHoliday = (date: string): string | undefined => (HOLIDAYS[date] ? t(HOLIDAY_KEYS[HOLIDAYS[date]]) : undefined);

export const holidayNote = (): string => t("holiday.note");
