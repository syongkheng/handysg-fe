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

/** Matches CONSENT_VERSIONS.PRIVACY "interim-2026-12-07.1" in backend/src/consent/Consent.ts. */
const INTERIM_PRIVACY: LegalSection = {
  title: "Interim version",
  body: "This is an interim version, dated 7 December 2026 (first update that day). It may change. HandySG operates this app. Contact details: to be confirmed.",
};

/** Matches CONSENT_VERSIONS.TERMS "interim-2026-12-06.2". */
const INTERIM: LegalSection = {
  title: "Interim version",
  body: "This is an interim version, dated 6 December 2026 (second update that day). It may change. HandySG operates this app. Contact details: to be confirmed.",
};

export const WHAT_WE_COLLECT: LegalSection = {
  title: "What we collect",
  body: "Your username, email and password, your date of birth, the addresses you save, and the details and any photos you add to a job. As a job goes on we also collect quotes, notes, messages, proposed new times, problem reports, reasons for cancelling or giving up a job, star ratings, and a record of who did what and when. If you apply to be a handyman, we also collect your full name, the trades you apply for and, for plumbers and electricians, your licence numbers, copies of your licences and the date each approved licence expires. Handymen can also turn on standby and pick preferred postal districts, which we store. While a handyman is on the way to a job, we also receive where their phone is (see Live location).",
};

export const WHO_SEES_ADDRESS: LegalSection = {
  title: "Who sees your address",
  body: "Before anyone accepts your job, approved handymen of that trade can see your description, district, when you need them and the call-out fee, but not your address. We hide phone numbers, email addresses, postal codes and unit numbers typed into the description where we recognise them, though not every one. The handyman who accepts sees your address, unit number, full description and username until they mark the job done. They see them again if you say it isn’t done, and no longer if the job is cancelled or they give it up. A finished or cancelled job stays in their list with its district, time, amounts and your description, with those contact details hidden where we recognise them. They also see your answers to their quotes, your reason if you cancel and your note if you say it isn’t done. If they tap Open in Maps, your postal code is sent to Google Maps.",
};

export const WHAT_CUSTOMERS_SEE: LegalSection = {
  title: "What customers see about a handyman",
  body: "When you accept a job, that customer can see your username, full name, trade, licence type and number, whether your name was checked against your licence, and how many jobs you’ve completed, and the average and number of ratings customers have given you. Your full name and licence number are hidden from them once the job is completed or cancelled. They also see your quotes, arrival estimate and notes, including your reason and note if you give up their job.",
};

export const MESSAGES: LegalSection = {
  title: "Messages",
  body: "Once a handyman accepts your job, you and they can message each other in the app until it is completed or cancelled. If the job goes back to open, the next handyman starts a new conversation. We hide phone numbers, email addresses, postal codes and unit numbers typed into a message where we recognise them, though not every one. Messages are stored encrypted and staff screens in the app don’t show them. They are kept after the job closes, and removed when the person who wrote them, or the customer who posted the job, deletes their account.",
};

export const JOB_UPDATES: LegalSection = {
  title: "Updates about your jobs",
  body: "We tell you about changes to your jobs and new messages with notifications in the app and by email. These emails name only the trade and ask you to open the app. You can’t turn them off yet. We also email a handyman when staff suspend or reinstate them. Standby emails to handymen are separate and only sent if turned on.",
};

export const JOB_PHOTOS: LegalSection = {
  title: "Job photos",
  body: "You can add up to 3 photos to a job. When one is uploaded we remove its location and other hidden data; whatever is visible in the picture stays. You can see your photos. Before anyone accepts, approved handymen see only how many there are. The handyman who accepts can see them until they mark the job done, again if you say it isn’t done, and no longer if the job is cancelled or they give it up. Removing a photo, which you can do while the job is open, or deleting your account queues it for removal. We don’t yet remove photos on a schedule.",
};

export const RATINGS: LegalSection = {
  title: "Ratings",
  body: "After a job is completed, the customer and the handyman can each give the other 1 to 5 stars, once. Customers see a handyman’s average and number of ratings. A handyman sees the customer’s while they hold the customer’s job and haven’t marked it done. Individual ratings aren’t listed, though with only one rating the average is that rating. A rating can’t be changed or removed, and it is kept, without your details, if you delete your account.",
};

export const NEW_TIMES: LegalSection = {
  title: "Changing the time",
  body: "After a job is accepted and before work starts, the customer or the handyman can propose a new day and time for the other to accept or decline. Proposals and answers are recorded on the job.",
};

export const STANDBY: LegalSection = {
  title: "Standby and preferred districts",
  body: "Handymen can turn on standby and pick preferred postal districts. With standby on, we email you when an urgent job in your approved trades opens in those districts (all districts if none are chosen); the email names only the trade. Standby is off unless you turn it on, and you can turn it off at any time. Both settings are cleared if you delete your account.",
};

export const LIVE_LOCATION: LegalSection = {
  title: "Live location",
  body: "While a handyman is on the way to your job, their phone sends its location to us about every few seconds and you can see where they are in the app until they arrive, the job is cancelled or given up, or the job is otherwise no longer on the way. We keep only their latest position, stored encrypted, and clear it as soon as they stop being on the way. We don’t keep a history of positions, show them to anyone else or include them in your data export. If they turn location off, you are told they aren’t sharing. If you are a handyman, once you tell the customer you’re on your way, the app asks to use your location and shares it, also when HandySG is in the background or your phone is locked if you allow location “Always”, until you arrive or the job is no longer on the way. You can say no and still set off. Sharing happens only from the phone app, not the website. The map is drawn from OpenStreetMap tiles, so the area being shown, and the network address of the device showing it, is requested from a map provider.",
};

export const PROBLEM_REPORTS: LegalSection = {
  title: "Problem reports",
  body: "If you report a problem with a job, we collect the category you pick, what you write, which job it is and when you sent it. What you write is stored encrypted. In the app only HandySG staff can read it, not the other person on the job. It is removed if you delete your account.",
};

export const STAFF_ACTIONS: LegalSection = {
  title: "What HandySG staff can see and do",
  body: "Staff can see a job’s details, including its description, quotes, history and notes, and the usernames of the people on it, but not its address. Staff screens in the app don’t show job photos. They can close a job a handyman has accepted, as completed or cancelled, and their reason is shown to both the customer and the handyman. They can suspend a handyman, who is shown the reason. What staff view and decide is recorded.",
};

export const PAYMENT: LegalSection = {
  title: "Quotes and payment",
  body: "The call-out fee is shown before you post a job. The handyman then sends a quote, and work doesn’t start until you approve it. HandySG doesn’t take payment in the app yet: you pay the handyman directly after the job is done. HandySG doesn’t charge a cancellation fee in the app. Cancellation rules may be added later. A job can’t be cancelled in the app once work has started.",
};

export const WHO_SEES_APPLICATION: LegalSection = {
  title: "Who sees your handyman application",
  body: "HandySG staff who review handyman applications can see your username, email, trade, full name, licence number and licence file. For plumbers and electricians, they confirm that your name matches your licence before approving, and record the date it expires. After that date you can’t take or start new work in that trade until you’re approved again, and jobs you haven’t started go back to other handymen. What they view and decide is recorded.",
};

export const HOW_WE_PROTECT: LegalSection = {
  title: "How we protect it",
  body: "Your addresses, date of birth, full name, messages, what you write in problem reports and a handyman’s live position are encrypted. Your password is stored only as a one-way hash. Licence documents and job photos are kept in private storage and shown through short-lived links to those allowed to see them. A copy of your data includes your own as email attachments.",
};

export const TERMS: readonly LegalSection[] = [
  INTERIM,
  {
    title: "Who can use HandySG",
    body: "You must be at least 18 years old to create or use a HandySG account. When you sign up, you confirm that the date of birth you give is true and that you are 18 or older. We may block or close an account if the holder is under 18.",
  },
  PAYMENT,
  RATINGS,
  STAFF_ACTIONS,
  { title: "Your personal data", body: "How we use your personal data is explained in our Privacy policy." },
];

export const PRIVACY_POLICY: readonly LegalSection[] = [
  INTERIM_PRIVACY,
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
  JOB_PHOTOS,
  MESSAGES,
  NEW_TIMES,
  RATINGS,
  STANDBY,
  LIVE_LOCATION,
  PROBLEM_REPORTS,
  STAFF_ACTIONS,
  JOB_UPDATES,
  HOW_WE_PROTECT,
  { title: "Records of agreement", body: "We record which version of the Terms and privacy policy you accepted, and when." },
  {
    title: "Your choices",
    body: "You can edit or delete your saved addresses; jobs you’ve already posted keep their own copy. You can change your password, which signs out your other devices, or reset a forgotten one with a code emailed to you, which signs out all of them. You can ask for a copy of your data or delete your account in the app. A copy includes your messages, every message on jobs you posted, your problem reports, the photos on jobs you posted, proposed times, the ratings you gave, the average and number of those you received, and your standby and district settings. A readable copy shows your date of birth and name unencrypted. Deleting your account removes your details from your account records, queues your licence files and job photos for removal, clears your standby and district settings and cancels your unfinished jobs. As a handyman, jobs you haven’t started go back to other handymen and started ones are cancelled. Job records stay without your address, description, photos or notes. Ratings stay without your details. Messages you wrote, every message on jobs you posted and what you wrote in problem reports are removed. We keep records that identify no one by name, such as when a request was made.",
  },
];
