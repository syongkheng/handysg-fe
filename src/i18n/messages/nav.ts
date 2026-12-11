import { defineMessages } from "../types";

/** Tab bar and page titles. Keys start with `nav.`. */
export const nav = defineMessages({
  en: {
    "nav.home": "Home",
    "nav.jobs": "Jobs",
    "nav.work": "Work",
    "nav.admin": "Admin",
    "nav.wallet": "Wallet",
    "nav.profile": "Profile",
    "nav.jobsNeedYou": { one: "Jobs, {count} needs you", other: "Jobs, {count} need you" },
    "nav.workOpen": { one: "Work, {count} open job", other: "Work, {count} open jobs" },
    "nav.workOpenMany": "Work, more than 99 open jobs",
  },
  zh: {
    "nav.home": "首页",
    "nav.jobs": "工单",
    "nav.work": "接单",
    "nav.admin": "管理",
    "nav.wallet": "钱包",
    "nav.profile": "我的",
    "nav.jobsNeedYou": { one: "工单，{count}项需要您处理", other: "工单，{count}项需要您处理" },
    "nav.workOpen": { one: "接单，{count}个待接工单", other: "接单，{count}个待接工单" },
    "nav.workOpenMany": "接单，超过99个待接工单",
  },
  ms: {
    "nav.home": "Utama",
    "nav.jobs": "Kerja saya",
    "nav.work": "Cari kerja",
    "nav.admin": "Admin",
    "nav.wallet": "Dompet",
    "nav.profile": "Profil",
    "nav.jobsNeedYou": { one: "Kerja saya, {count} memerlukan anda", other: "Kerja saya, {count} memerlukan anda" },
    "nav.workOpen": { one: "Cari kerja, {count} kerja terbuka", other: "Cari kerja, {count} kerja terbuka" },
    "nav.workOpenMany": "Cari kerja, lebih daripada 99 kerja terbuka",
  },
  ta: {
    "nav.home": "முகப்பு",
    "nav.jobs": "வேலைகள்",
    "nav.work": "பணி",
    "nav.admin": "நிர்வாகம்",
    "nav.wallet": "பணப்பை",
    "nav.profile": "சுயவிவரம்",
    "nav.jobsNeedYou": { one: "வேலைகள், {count} உங்கள் கவனம் தேவை", other: "வேலைகள், {count} உங்கள் கவனம் தேவை" },
    "nav.workOpen": { one: "பணி, {count} திறந்த வேலை", other: "பணி, {count} திறந்த வேலைகள்" },
    "nav.workOpenMany": "பணி, 99-க்கும் மேற்பட்ட திறந்த வேலைகள்",
  },
});
