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
  body: "This is an interim version, dated 5 December 2026. It may change. HandySG operates this app. Contact details: to be confirmed.",
};

export const WHAT_WE_COLLECT: LegalSection = {
  title: "What we collect",
  body: "Your username, email and password, your date of birth, the addresses you save, and the details you add to a job. If you apply to be a handyman, we also collect your full name, the trades you apply for and, for plumbers and electricians, your licence numbers and copies of your licences.",
};

export const WHO_SEES_ADDRESS: LegalSection = {
  title: "Who sees your address",
  body: "Handymen can’t accept jobs in the app yet, so none of them can see your address.",
};

export const WHO_SEES_APPLICATION: LegalSection = {
  title: "Who sees your handyman application",
  body: "HandySG staff who review handyman applications can see your username, email, trade, full name, licence number and licence file. For plumbers and electricians, they confirm that your name matches your licence before approving. What they view and decide is recorded.",
};

export const HOW_WE_PROTECT: LegalSection = {
  title: "How we protect it",
  body: "Your addresses, date of birth and full name are encrypted. Your password is stored only as a one-way hash. Licence documents are kept in private storage. Staff view them through short-lived links; a copy of your data includes them as email attachments.",
};

export const TERMS: readonly LegalSection[] = [
  INTERIM,
  {
    title: "Who can use HandySG",
    body: "You must be at least 18 years old to create or use a HandySG account. When you sign up, you confirm that the date of birth you give is true and that you are 18 or older. We may block or close an account if the holder is under 18.",
  },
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
  WHO_SEES_APPLICATION,
  HOW_WE_PROTECT,
  { title: "Records of agreement", body: "We record which version of the Terms and privacy policy you accepted, and when." },
  {
    title: "Your choices",
    body: "You can ask for a copy of your data or delete your account in the app. A readable copy shows your date of birth and name unencrypted. Deleting your account removes them from your account records and queues your licence files for removal. We keep records that identify no one by name, such as when a request was made.",
  },
];
