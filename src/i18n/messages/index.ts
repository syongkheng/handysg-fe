import { auth } from "./auth";
import { common } from "./common";
import { job } from "./job";
import { jobpage } from "./jobpage";
import { home } from "./home";
import { jobs } from "./jobs";
import { notify } from "./notify";
import { nav } from "./nav";
import { settings } from "./settings";
import { trade } from "./trade";

/**
 * Every area's messages, in each language. To add an area: create `messages/<area>.ts` with
 * `defineMessages`, import it here and spread it into all four lines below.
 */
export const areas = { auth, common, home, job, jobpage, jobs, nav, notify, settings, trade } as const;

export const catalogs = {
  en: { ...auth.en, ...common.en, ...job.en, ...jobpage.en, ...nav.en, ...notify.en, ...jobs.en, ...home.en, ...settings.en, ...trade.en },
  zh: { ...auth.zh, ...common.zh, ...job.zh, ...jobpage.zh, ...nav.zh, ...notify.zh, ...jobs.zh, ...home.zh, ...settings.zh, ...trade.zh },
  ms: { ...auth.ms, ...common.ms, ...job.ms, ...jobpage.ms, ...nav.ms, ...notify.ms, ...jobs.ms, ...home.ms, ...settings.ms, ...trade.ms },
  ta: { ...auth.ta, ...common.ta, ...job.ta, ...jobpage.ta, ...nav.ta, ...notify.ta, ...jobs.ta, ...home.ta, ...settings.ta, ...trade.ta },
} as const;

export type Messages = typeof catalogs.en;
export type MessageKey = keyof Messages;
