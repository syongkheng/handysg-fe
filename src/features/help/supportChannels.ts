import { t } from "@/i18n";
import type { IconName } from "@/components";
import type { SupportContact } from "@/config/support";

export interface SupportChannel {
  key: "email" | "phone" | "whatsapp";
  label: string;
  /** What the person sees under the label. */
  detail: string;
  href: string;
  icon: IconName;
}

/** Only the channels that are set, in a fixed order. */
export function supportChannels(contact: SupportContact): SupportChannel[] {
  const channels: SupportChannel[] = [];
  if (contact.email) channels.push({ key: "email", label: t("help.email"), detail: contact.email, href: `mailto:${encodeURIComponent(contact.email).replace(/%40/g, "@")}`, icon: "mail" });
  if (contact.phone) channels.push({ key: "phone", label: t("help.call"), detail: contact.phone, href: `tel:${contact.phone.replace(/[^\d+]/g, "")}`, icon: "phone" });
  if (contact.whatsapp) channels.push({ key: "whatsapp", label: t("help.whatsapp"), detail: `+${contact.whatsapp}`, href: `https://wa.me/${contact.whatsapp}`, icon: "message" });
  return channels;
}
