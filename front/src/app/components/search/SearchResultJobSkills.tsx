import { type FrIconClassName, fr } from "@codegouvfr/react-dsfr";
import type { ReactNode } from "react";
import type { SkillLabel } from "shared";
import { searchResultContent } from "src/app/contents/search/content";

const hardSkillIconId: FrIconClassName = "fr-icon-tools-line";
const softSkillIconId: FrIconClassName = "fr-icon-user-line";

const hardSkillBadgeClassName = fr.cx(
  "fr-badge",
  "fr-badge--sm",
  "fr-badge--blue-cumulus",
  "fr-badge--icon-left",
  hardSkillIconId,
);
const softSkillBadgeClassName = fr.cx(
  "fr-badge",
  "fr-badge--sm",
  "fr-badge--purple-glycine",
  "fr-badge--icon-left",
  softSkillIconId,
);

type SearchResultJobSkillsProps = {
  hardSkillLabels: SkillLabel[];
  softSkillLabels: SkillLabel[];
};

export const SearchResultJobSkills = ({
  hardSkillLabels,
  softSkillLabels,
}: SearchResultJobSkillsProps): ReactNode => {
  const skillBadges = [
    ...hardSkillLabels.map((label) => ({
      label,
      className: hardSkillBadgeClassName,
    })),
    ...softSkillLabels.map((label) => ({
      label,
      className: softSkillBadgeClassName,
    })),
  ];
  if (skillBadges.length === 0) return null;

  return (
    <>
      <p className={fr.cx("fr-text--bold", "fr-mb-1v", "fr-mt-2w")}>
        {searchResultContent.jobSkills.title}
      </p>
      <p className={fr.cx("fr-text--sm", "fr-hint-text", "fr-mb-1w")}>
        {searchResultContent.jobSkills.description}
      </p>
      <ul className={fr.cx("fr-badges-group")}>
        {skillBadges.map(({ label, className }) => (
          <li key={`${className}-${label}`}>
            <span className={className}>{label}</span>
          </li>
        ))}
      </ul>
      <ul className={fr.cx("fr-badges-group", "fr-mb-0")}>
        {hardSkillLabels.length > 0 && (
          <li>
            <span className={hardSkillBadgeClassName}>
              {searchResultContent.jobSkills.hardSkillLegend}
            </span>
          </li>
        )}
        {softSkillLabels.length > 0 && (
          <li>
            <span className={softSkillBadgeClassName}>
              {searchResultContent.jobSkills.softSkillLegend}
            </span>
          </li>
        )}
      </ul>
    </>
  );
};
