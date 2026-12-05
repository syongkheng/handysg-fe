import { AppText, Card } from "@/components";
import { space } from "@/theme";
import type { LegalSection } from "./content";

/** One card per section: a heading and its plain-language text. */
export function LegalSections({ sections }: { sections: readonly LegalSection[] }) {
  return (
    <>
      {sections.map((s) => (
        <Card key={s.title} style={{ gap: space[1] }}>
          <AppText variant="md" weight={600} accessibilityRole="header">
            {s.title}
          </AppText>
          <AppText variant="sm" tone="textMuted">
            {s.body}
          </AppText>
        </Card>
      ))}
    </>
  );
}
