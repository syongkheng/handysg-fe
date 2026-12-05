import type { Href } from "expo-router";
import { AppBar, Screen } from "@/components";
import { PRIVACY_POLICY, TERMS } from "./content";
import { LegalSections } from "./LegalSections";

const DOCUMENTS = {
  terms: { title: "Terms and Conditions", sections: TERMS },
  privacy: { title: "Privacy policy", sections: PRIVACY_POLICY },
} as const;

/**
 * A legal document as a pushed page. Used at the root (/terms, /privacy) and inside the sign-up
 * modal (/register/terms, /register/privacy), where Back returns to the form with its draft.
 */
export function LegalPage({ document, parent, fallbackHref }: { document: keyof typeof DOCUMENTS; parent: string; fallbackHref: Href }) {
  const { title, sections } = DOCUMENTS[document];
  return (
    <Screen header={<AppBar title={title} parent={parent} fallbackHref={fallbackHref} />}>
      <LegalSections sections={sections} />
    </Screen>
  );
}
