import { type FrIconClassName, fr } from "@codegouvfr/react-dsfr";
import type { TagProps } from "@codegouvfr/react-dsfr/Tag";
import TagsGroup from "@codegouvfr/react-dsfr/TagsGroup";
import type { ReactNode } from "react";
import {
  isInternalOfferDto,
  type MacroCompetenceLabel,
  type OfferDto,
} from "shared";
import { useStyles } from "tss-react/dsfr";
import "./SearchResultJobSkills.scss";

const componentRootClassName = "im-search-result-job-skills";

const hardSkillIconId: FrIconClassName = "fr-icon-tools-line";
const softSkillIconId: FrIconClassName = "fr-icon-user-line";

const toSkillTags = (
  labels: MacroCompetenceLabel[],
  iconId: FrIconClassName,
  className: string,
): TagProps[] =>
  labels.map((label) => ({
    children: label,
    iconId,
    className,
  }));

type SearchResultJobSkillsProps = {
  searchResult: OfferDto;
  shouldShowHardSkills: boolean;
};

export const SearchResultJobSkills = ({
  searchResult,
  shouldShowHardSkills,
}: SearchResultJobSkillsProps): ReactNode => {
  const { cx } = useStyles();
  if (!isInternalOfferDto(searchResult)) return null;

  const hardSkillLabels = shouldShowHardSkills
    ? (searchResult.hardSkillLabels ?? [])
    : [];
  const softSkillLabels = searchResult.softSkillLabels ?? [];
  const [firstTag, ...otherTags] = [
    ...toSkillTags(
      hardSkillLabels,
      hardSkillIconId,
      `${componentRootClassName}__tag--hard-skill`,
    ),
    ...toSkillTags(
      softSkillLabels,
      softSkillIconId,
      `${componentRootClassName}__tag--soft-skill`,
    ),
  ];
  if (!firstTag) return null;

  return (
    <>
      <p className={fr.cx("fr-text--bold", "fr-mb-1v", "fr-mt-2w")}>
        Ce qui vous aidera
      </p>
      <p className={fr.cx("fr-text--sm", "fr-hint-text", "fr-mb-1w")}>
        L’immersion est particulièrement adaptée pour les candidats qui ont ces
        compétences, mais elles ne sont pas obligatoires pour faire une demande.
      </p>
      <TagsGroup
        smallTags
        className={`${componentRootClassName}__tags`}
        tags={[firstTag, ...otherTags]}
      />
      <p className={fr.cx("fr-text--xs", "fr-mb-0")}>
        {hardSkillLabels.length > 0 && (
          <span className={fr.cx("fr-mr-1w")}>
            <span
              className={cx(
                fr.cx(hardSkillIconId, "fr-icon--xs", "fr-mr-1v"),
                `${componentRootClassName}__legend-icon--hard-skill`,
              )}
              aria-hidden="true"
            />
            Savoir-faire
          </span>
        )}
        {softSkillLabels.length > 0 && (
          <span>
            <span
              className={cx(
                fr.cx(softSkillIconId, "fr-icon--xs", "fr-mr-1v"),
                `${componentRootClassName}__legend-icon--soft-skill`,
              )}
              aria-hidden="true"
            />
            Savoir-être
          </span>
        )}
      </p>
    </>
  );
};
