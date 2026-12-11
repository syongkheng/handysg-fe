import { defineMessages } from "../types";

/** Small app-wide screens and labels: not found, version, banner counts. Keys start with `app.`. */
export const app = defineMessages({
  en: {
    "app.notFoundTitle": "Page not found",
    "app.notFoundBody": "This page doesn't exist.",
    "app.goHome": "Go to the home screen",
    "app.version": "Version {version}",
    "app.newMessages": "{count} new messages",
  },
  zh: {
    "app.notFoundTitle": "找不到页面",
    "app.notFoundBody": "这个页面不存在。",
    "app.goHome": "回到主页",
    "app.version": "版本 {version}",
    "app.newMessages": "{count} 条新消息",
  },
  ms: {
    "app.notFoundTitle": "Halaman tidak ditemui",
    "app.notFoundBody": "Halaman ini tidak wujud.",
    "app.goHome": "Pergi ke skrin utama",
    "app.version": "Versi {version}",
    "app.newMessages": "{count} mesej baharu",
  },
  ta: {
    "app.notFoundTitle": "பக்கம் கிடைக்கவில்லை",
    "app.notFoundBody": "இந்தப் பக்கம் இல்லை.",
    "app.goHome": "முகப்புத் திரைக்குச் செல்",
    "app.version": "பதிப்பு {version}",
    "app.newMessages": "{count} புதிய செய்திகள்",
  },
});
