/**
 * The interim Terms and Conditions and privacy policy, and the facts the Data Usage Guide shares
 * with the policy. State only what is true today: nothing about features that aren't built, and no
 * retention periods or other promises until they are decided. When the wording of a document
 * changes, change its version in backend/src/consent/Consent.ts too: that is what users agreed to.
 */
export interface LegalSection {
  title: string;
  body: string;
}

const INTERIM: LegalSection = {
  title: "Interim version",
  body: "This is an interim version, dated 6 December 2026. It may change. HandySG operates this app. Contact details: to be confirmed.",
};

export const WHAT_WE_COLLECT: LegalSection = {
  title: "What we collect",
  body: "Your username, email and password, your date of birth, the addresses you save, and the details you add to a job. As a job goes on we also collect quotes, notes, messages, problem reports, reasons for cancelling or giving up a job, and a record of who did what and when. If you apply to be a handyman, we also collect your full name, the trades you apply for and, for plumbers and electricians, your licence numbers and copies of your licences.",
};

export const WHO_SEES_ADDRESS: LegalSection = {
  title: "Who sees your address",
  body: "Before anyone accepts your job, approved handymen of that trade can see your description, district, when you need them and the call-out fee, but not your address. We hide phone numbers, email addresses, postal codes and unit numbers typed into the description where we recognise them, though not every one. The handyman who accepts sees your address, unit number, full description and username until they mark the job done. They see them again if you say it isn’t done, and no longer if the job is cancelled or they give it up. A finished or cancelled job stays in their list with its district, time, amounts and your description, with those contact details hidden where we recognise them. They also see your answers to their quotes, your reason if you cancel and your note if you say it isn’t done. If they tap Open in Maps, your postal code is sent to Google Maps.",
};

export const WHAT_CUSTOMERS_SEE: LegalSection = {
  title: "What customers see about a handyman",
  body: "When you accept a job, that customer can see your username, full name, trade, licence type and number, whether your name was checked against your licence, and how many jobs you’ve completed. Your full name and licence number are hidden from them once the job is completed or cancelled. They also see your quotes, arrival estimate and notes, including your reason and note if you give up their job.",
};

export const MESSAGES: LegalSection = {
  title: "Messages",
  body: "Once a handyman accepts your job, you and they can message each other in the app until it is completed or cancelled. If the job goes back to open, the next handyman starts a new conversation. We hide phone numbers, email addresses, postal codes and unit numbers typed into a message where we recognise them, though not every one. Messages are stored encrypted and staff screens in the app don’t show them. They are kept after the job closes, and removed when the person who wrote them, or the customer who posted the job, deletes their account.",
};

export const JOB_UPDATES: LegalSection = {
  title: "Updates about your jobs",
  body: "We tell you about changes to your jobs and new messages with notifications in the app and by email. These emails name only the trade and ask you to open the app. You can’t turn them off yet. We also email a handyman when staff suspend or reinstate them.",
};

export const PROBLEM_REPORTS: LegalSection = {
  title: "Problem reports",
  body: "If you report a problem with a job, we collect the category you pick, what you write, which job it is and when you sent it. What you write is stored encrypted. In the app only HandySG staff can read it, not the other person on the job. It is removed if you delete your account.",
};

export const STAFF_ACTIONS: LegalSection = {
  title: "What HandySG staff can see and do",
  body: "Staff can see a job’s details, including its description, quotes, history and notes, and the usernames of the people on it, but not its address. They can close a job a handyman has accepted, as completed or cancelled, and their reason is shown to both the customer and the handyman. They can suspend a handyman, who is shown the reason. What staff view and decide is recorded.",
};

export const PAYMENT: LegalSection = {
  title: "Quotes and payment",
  body: "The call-out fee is shown before you post a job. The handyman then sends a quote, and work doesn’t start until you approve it. HandySG doesn’t take payment in the app yet: you pay the handyman directly after the job is done. HandySG doesn’t charge a cancellation fee in the app. Cancellation rules may be added later. A job can’t be cancelled in the app once work has started.",
};

export const WHO_SEES_APPLICATION: LegalSection = {
  title: "Who sees your handyman application",
  body: "HandySG staff who review handyman applications can see your username, email, trade, full name, licence number and licence file. For plumbers and electricians, they confirm that your name matches your licence before approving. What they view and decide is recorded.",
};

export const HOW_WE_PROTECT: LegalSection = {
  title: "How we protect it",
  body: "Your addresses, date of birth, full name, messages and what you write in problem reports are encrypted. Your password is stored only as a one-way hash. Licence documents are kept in private storage. Staff view them through short-lived links; a copy of your data includes them as email attachments.",
};

export const TERMS: readonly LegalSection[] = [
  INTERIM,
  {
    title: "Who can use HandySG",
    body: "You must be at least 18 years old to create or use a HandySG account. When you sign up, you confirm that the date of birth you give is true and that you are 18 or older. We may block or close an account if the holder is under 18.",
  },
  PAYMENT,
  STAFF_ACTIONS,
  { title: "Your personal data", body: "How we use your personal data is explained in our Privacy policy." },
];

export const PRIVACY_POLICY: readonly LegalSection[] = [
  INTERIM,
  WHAT_WE_COLLECT,
  {
    title: "Date of birth",
    body: "We ask for your date of birth to check that you are at least 18. We store it encrypted. If you are under 18 when signing up, we do not create an account or save the date. If an existing account holder gives a date under 18, we lock the account and do not save the date.",
  },
  {
    title: "Full name (handyman applicants only)",
    body: "If you apply to be a handyman, we ask for your full name. HandySG staff who review applications can see it, and for plumbers and electricians they confirm that it matches your licence. We store it encrypted, and we record when staff view or decide on your application.",
  },
  WHO_SEES_ADDRESS,
  WHAT_CUSTOMERS_SEE,
  WHO_SEES_APPLICATION,
  MESSAGES,
  PROBLEM_REPORTS,
  STAFF_ACTIONS,
  JOB_UPDATES,
  HOW_WE_PROTECT,
  { title: "Records of agreement", body: "We record which version of the Terms and privacy policy you accepted, and when." },
  {
    title: "Your choices",
    body: "You can edit or delete your saved addresses; jobs you’ve already posted keep their own copy. You can change your password, which signs out your other devices, or reset a forgotten one with a code emailed to you, which signs out all of them. You can ask for a copy of your data or delete your account in the app. A copy includes your messages, every message on jobs you posted, and your problem reports. A readable copy shows your date of birth and name unencrypted. Deleting your account removes your details from your account records, queues your licence files for removal and cancels your unfinished jobs. As a handyman, jobs you haven’t started go back to other handymen and started ones are cancelled. Job records stay without your address, description or notes. Messages you wrote, every message on jobs you posted and what you wrote in problem reports are removed. We keep records that identify no one by name, such as when a request was made.",
  },
];
