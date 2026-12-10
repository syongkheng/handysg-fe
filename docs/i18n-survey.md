# Copy survey for internationalisation (HFE-23)

Counted on 10 December 2026 from `src/` (non-test code). Counts are regex-based, so treat them as the right order of magnitude, not exact.

## Scale

- 270 source files (181 `.tsx`, 89 `.ts`) in `app`, `features`, `components`, `hooks`, `auth`.
- About 610 JSX props or text nodes with visible copy (`title=`, `label=`, `placeholder=`, `accessibilityLabel=`, `>Text<`).
- About 880 further English string literals (multi-word sentences, returned by helpers, passed in objects).
- Roughly 1,300 translatable strings in about 150 files in all, before counting strings assembled from pieces.
- Biggest areas (strings / files): `app` 445 / 38, `features/jobs` 188 / 24, `features/work` 120 / 17, `features/admin` 84 / 12, `features/handyman` 75 / 13, `features/photos` 31 / 9, `features/report` 28 / 9, `features/legal` 26 / 3 (stays English), `features/notify` 25, `features/events` 24, `features/chat` 23.
- 137 test files assert on English text. Many do so by exact string, so the default language in tests must stay English.

## How copy is written today

- Inline in components (most of it): `<AppText>Your job is open</AppText>`, `title="..."`, `accessibilityLabel="..."`.
- Wording helpers returning sentences: `features/notify/wording.ts` (notice titles and bodies), `features/events/bannerCopy.ts`, `features/offers/offerText.ts` and `features/work/offerText.ts`, `features/jobs/timeWording.ts`, `features/jobs/jobFormat.ts` (status words, trade names, time slots), `features/handyman/*` (licence and application copy), `features/help/*`.
- Sentences are built from pieces in places, which does not translate: English articles (`a` / `an` + trade), "Your {trade} ..." chains, `s` appended for plurals (about 36 plural spots), and names joined with punctuation.
- Dates and money are formatted by hand, not with `Intl`: `jobFormat.ts` (`dayLabel`, `dayChip`, `formatDate`, `formatWhen`, `formatPostedAt`: English month and weekday tables, `9:05am` clocks) and `work/amount.ts`, `handyman/earningsFormat.ts`, `jobs/QuoteCard`/`QuoteSection`/`BookingBar` (`S$` + `toFixed(2)`). Singapore time is computed by a fixed +8 hour offset, which must stay.
- Server text: `ApiError.message` comes from the backend (English) or from `api/client.ts` (`MESSAGES.network`, `timeout`, `badResponse`). Screens show it as is. Server-sent emails and push stay English for now.
- Legal text (`features/legal`, `app/terms.tsx`, `app/privacy.tsx`, consent lines) stays English until a lawyer approves each language.
- No i18n library or locale detection exists. `features/settings/languages.ts` lists English only. The theme preference is held in memory only, and there is no plain (non-secure) key-value storage.
- Fonts: Inter 400/500/600/700 through `fontFamily(weight)`. Inter has no Chinese or Tamil glyphs, so those characters come from the system font.

## Approach

1. A small in-house typed `t()` in `src/i18n` (no i18n-js): about 1,300 keys, four languages, one plural rule set; `expo-localization` (Expo's documented source of the device language) is the only new dependency.
2. Convert the highest-traffic customer and handyman flows first, in the order: tab bar and titles, Home, booking, job list and detail, auth, notices and banners, Work core, Profile and Settings, Help, common buttons and errors.
3. Everything else stays English and works unchanged. `docs/i18n.md` (outside git) records the mechanical migration path and what remains.
