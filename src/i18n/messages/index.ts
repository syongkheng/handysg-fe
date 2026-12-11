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
import { report } from "./report";
import { photos } from "./photos";
import { chat } from "./chat";
import { offers } from "./offers";
import { workjob } from "./workjob";

/**
 * Every area's messages, in each language. To add an area: create `messages/<area>.ts` with
 * `defineMessages`, import it here and spread it into all four lines below.
 */
export const areas = { auth, book, common, help, holiday, home, job, jobpage, jobs, nav, notify, panel, settings, trade, work, workjob, offers, chat, photos, report } as const;

export const catalogs = {
  en: { ...auth.en, ...common.en, ...job.en, ...jobpage.en, ...nav.en, ...panel.en, ...holiday.en, ...help.en, ...work.en, ...book.en, ...notify.en, ...jobs.en, ...home.en, ...settings.en, ...trade.en, ...workjob.en, ...offers.en, ...chat.en, ...photos.en, ...report.en },
  zh: { ...auth.zh, ...common.zh, ...job.zh, ...jobpage.zh, ...nav.zh, ...panel.zh, ...holiday.zh, ...help.zh, ...work.zh, ...book.zh, ...notify.zh, ...jobs.zh, ...home.zh, ...settings.zh, ...trade.zh, ...workjob.zh, ...offers.zh, ...chat.zh, ...photos.zh, ...report.zh },
  ms: { ...auth.ms, ...common.ms, ...job.ms, ...jobpage.ms, ...nav.ms, ...panel.ms, ...holiday.ms, ...help.ms, ...work.ms, ...book.ms, ...notify.ms, ...jobs.ms, ...home.ms, ...settings.ms, ...trade.ms, ...workjob.ms, ...offers.ms, ...chat.ms, ...photos.ms, ...report.ms },
  ta: { ...auth.ta, ...common.ta, ...job.ta, ...jobpage.ta, ...nav.ta, ...panel.ta, ...holiday.ta, ...help.ta, ...work.ta, ...book.ta, ...notify.ta, ...jobs.ta, ...home.ta, ...settings.ta, ...trade.ta, ...workjob.ta, ...offers.ta, ...chat.ta, ...photos.ta, ...report.ta },
} as const;

export type Messages = typeof catalogs.en;
export type MessageKey = keyof Messages;
