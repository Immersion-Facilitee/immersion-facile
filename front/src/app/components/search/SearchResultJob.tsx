import { fr } from "@codegouvfr/react-dsfr";
import DOMPurify from "dompurify";
import type { ReactNode } from "react";
import { ContentCard } from "react-design-system";
import {
  type ImmersionActivities,
  isInternalOfferDto,
  makeAppellationInformationUrl,
  makeNafClassInformationUrl,
  type OfferDto,
} from "shared";
import { searchResultContent } from "src/app/contents/search/content";
import { addLineBreakOnNewLines } from "src/app/utils/html.utils";
import { useStyles } from "tss-react/dsfr";
import { SearchResultJobSkills } from "./SearchResultJobSkills";
import type { SearchResultDomIds } from "./searchResult.helpers";

type SearchResultJobProps = {
  searchResult: OfferDto;
  asAccordion: boolean;
  searchResultIds: SearchResultDomIds;
  shouldShowHardSkills: boolean;
};

type JobInformationLink = {
  id: string;
  label: string;
  href: string;
};

const getImmersionActivities = ({
  appellations,
}: OfferDto): ImmersionActivities | undefined =>
  appellations.length === 1 ? appellations[0].immersionActivities : undefined;

export const SearchResultJob = ({
  searchResult,
  asAccordion,
  searchResultIds,
  shouldShowHardSkills,
}: SearchResultJobProps): ReactNode => {
  const { cx } = useStyles();
  const { appellations, romeLabel, rome, naf } = searchResult;
  const title =
    appellations.length > 0
      ? appellations.map(({ appellationLabel }) => appellationLabel).join(", ")
      : romeLabel;
  const links: JobInformationLink[] = [
    {
      id: searchResultIds.appellationInformationLink,
      label: searchResultContent.job.appellationInformationLink,
      href: makeAppellationInformationUrl(rome),
    },
    {
      id: searchResultIds.nafInformationLink,
      label: searchResultContent.job.nafInformationLink,
      href: makeNafClassInformationUrl(naf),
    },
  ];
  const renderLink = (
    { id, label, href }: JobInformationLink,
    className?: string,
  ): ReactNode => (
    <a
      key={id}
      id={id}
      className={cx(fr.cx("fr-link", "fr-link--sm"), className)}
      href={href}
      target="_blank"
      rel="noreferrer"
    >
      {label}
    </a>
  );
  const immersionActivities = getImmersionActivities(searchResult);
  const immersionActivitiesSection = immersionActivities ? (
    <>
      <h3 className={fr.cx("fr-text--md", "fr-mb-1w")}>
        {searchResultContent.job.immersionActivitiesTitle}
      </h3>
      <p
        className={fr.cx("fr-mb-0")}
        dangerouslySetInnerHTML={{
          __html: DOMPurify.sanitize(
            addLineBreakOnNewLines(immersionActivities),
          ),
        }}
      />
    </>
  ) : null;

  if (asAccordion)
    return (
      <ContentCard title={title} accordionId={searchResultIds.jobAccordion}>
        {immersionActivitiesSection}
        {isInternalOfferDto(searchResult) && (
          <SearchResultJobSkills
            hardSkillLabels={
              shouldShowHardSkills ? searchResult.hardSkillLabels || [] : []
            }
            softSkillLabels={searchResult.softSkillLabels || []}
          />
        )}
        <ul className={fr.cx("fr-raw-list", "fr-mt-2w")}>
          {links.map((link, index) => (
            <li key={link.id} className={fr.cx(index > 0 && "fr-mt-1w")}>
              {renderLink(link)}
            </li>
          ))}
        </ul>
      </ContentCard>
    );

  return (
    <ContentCard
      title={title}
      titleAside={links.map((link, index) =>
        renderLink(link, fr.cx(index < links.length - 1 && "fr-mr-2w")),
      )}
    >
      {immersionActivitiesSection && (
        <div className={fr.cx("fr-mt-2w")}>{immersionActivitiesSection}</div>
      )}
      {isInternalOfferDto(searchResult) && (
        <SearchResultJobSkills
          hardSkillLabels={
            shouldShowHardSkills ? searchResult.hardSkillLabels || [] : []
          }
          softSkillLabels={searchResult.softSkillLabels || []}
        />
      )}
    </ContentCard>
  );
};
