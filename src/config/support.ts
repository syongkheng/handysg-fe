import { env, type SupportEnv } from "./env";

/**
 * How to reach HandySG, for the Help and safety page. The owner has not chosen a channel yet, so every
 * field is undefined until its EXPO_PUBLIC_SUPPORT_* key is filled in (see env.example); the page shows
 * only the channels that are set. Public details only: they ship inside the app.
 */
export type SupportContact = SupportEnv;

export const support: SupportContact = env.support;
