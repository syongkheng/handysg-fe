/**
 * Singapore public holidays, for a note in the booking day list ("fewer handymen, may take longer").
 *
 * Source: MOM's published list (https://www.mom.gov.sg/employment-practices/public-holidays), checked
 * 9 Dec 2026. Includes the Monday off-days MOM names for holidays that fall on a Sunday.
 * NEEDS A YEARLY REVIEW: add the next year's list each year, and re-check the dates MOM announces
 * late (Hari Raya, Deepavali). Bookings only reach 7 days ahead, so a missing year just means no note.
 */
const HOLIDAYS: Record<string, string> = {
  "2026-12-25": "Christmas Day",
  "2027-01-01": "New Year’s Day",
  "2027-02-06": "Chinese New Year",
  "2027-02-07": "Chinese New Year",
  "2027-02-08": "Chinese New Year (off in lieu)",
  "2027-03-10": "Hari Raya Puasa",
  "2027-03-26": "Good Friday",
  "2027-05-01": "Labour Day",
  "2027-05-17": "Hari Raya Haji",
  "2027-05-20": "Vesak Day",
  "2027-08-09": "National Day",
  "2027-10-28": "Deepavali",
  "2027-12-25": "Christmas Day",
};

/** The holiday's name for a Singapore date ("YYYY-MM-DD"), or undefined on an ordinary day. */
export const publicHoliday = (date: string): string | undefined => HOLIDAYS[date];

export const HOLIDAY_NOTE = "Public holiday: fewer handymen, may take longer.";
