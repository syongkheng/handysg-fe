import { auth } from "./auth";
import { common } from "./common";
import { job } from "./job";
import { jobpage } from "./jobpage";
import { home } from "./home";
import { jobs } from "./jobs";
import { notify } from "./notify";
import { book } from "./book";
import { work } from "./work";
import { help } from "./help";
import { holiday } from "./holiday";
import { panel } from "./panel";
import { nav } from "./nav";
import { settings } from "./settings";
import { trade } from "./trade";
import { handyman } from "./handyman";
import { account } from "./account";
import { app } from "./app";
import { tracking } from "./tracking";
import { issues } from "./issues";
import { pinned } from "./pinned";
import { report } from "./report";
import { photos } from "./photos";
import { chat } from "./chat";
import { offers } from "./offers";
import { workjob } from "./workjob";
import { favs } from "./favs";
import { social } from "./social";
import { membership } from "./membership";
import { statements } from "./statements";
import { support } from "./support";

/**
 * Every area's messages, in each language. To add an area: create `messages/<area>.ts` with
 * `defineMessages`, import it here and spread it into all four lines below.
 */
export const areas = { auth, book, common, help, holiday, home, job, jobpage, jobs, nav, notify, panel, settings, trade, work, workjob, offers, chat, photos, report, pinned, issues, tracking, app, account, handyman, favs, social, membership, statements, support } as const;

export const catalogs = {
  en: { ...auth.en, ...common.en, ...job.en, ...jobpage.en, ...nav.en, ...panel.en, ...holiday.en, ...help.en, ...work.en, ...book.en, ...notify.en, ...jobs.en, ...home.en, ...settings.en, ...trade.en, ...workjob.en, ...offers.en, ...chat.en, ...photos.en, ...report.en, ...pinned.en, ...issues.en, ...tracking.en, ...app.en, ...account.en, ...handyman.en, ...favs.en, ...social.en, ...membership.en, ...statements.en, ...support.en },
  zh: { ...auth.zh, ...common.zh, ...job.zh, ...jobpage.zh, ...nav.zh, ...panel.zh, ...holiday.zh, ...help.zh, ...work.zh, ...book.zh, ...notify.zh, ...jobs.zh, ...home.zh, ...settings.zh, ...trade.zh, ...workjob.zh, ...offers.zh, ...chat.zh, ...photos.zh, ...report.zh, ...pinned.zh, ...issues.zh, ...tracking.zh, ...app.zh, ...account.zh, ...handyman.zh, ...favs.zh, ...social.zh, ...membership.zh, ...statements.zh, ...support.zh },
  ms: { ...auth.ms, ...common.ms, ...job.ms, ...jobpage.ms, ...nav.ms, ...panel.ms, ...holiday.ms, ...help.ms, ...work.ms, ...book.ms, ...notify.ms, ...jobs.ms, ...home.ms, ...settings.ms, ...trade.ms, ...workjob.ms, ...offers.ms, ...chat.ms, ...photos.ms, ...report.ms, ...pinned.ms, ...issues.ms, ...tracking.ms, ...app.ms, ...account.ms, ...handyman.ms, ...favs.ms, ...social.ms, ...membership.ms, ...statements.ms, ...support.ms },
  ta: { ...auth.ta, ...common.ta, ...job.ta, ...jobpage.ta, ...nav.ta, ...panel.ta, ...holiday.ta, ...help.ta, ...work.ta, ...book.ta, ...notify.ta, ...jobs.ta, ...home.ta, ...settings.ta, ...trade.ta, ...workjob.ta, ...offers.ta, ...chat.ta, ...photos.ta, ...report.ta, ...pinned.ta, ...issues.ta, ...tracking.ta, ...app.ta, ...account.ta, ...handyman.ta, ...favs.ta, ...social.ta, ...membership.ta, ...statements.ta, ...support.ta },
} as const;

export type Messages = typeof catalogs.en;
export type MessageKey = keyof Messages;
