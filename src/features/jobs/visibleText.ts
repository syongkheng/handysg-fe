/** Characters that take no visible space: soft hyphens, zero-width and direction marks, blank fillers. */
const INVISIBLE = /[\u0000-\u0008\u000E-\u001F\u007F-\u009F­͏؜ᅟᅠ឴឵᠎​-‏‪-‮⁠-⁯⠀ㅤ︀-️﻿ﾠ]/g;

/** What a reader would see of a typed note, trimmed: blank or invisible characters don't count. */
export const visibleText = (text: string): string => text.replace(INVISIBLE, "").trim();
