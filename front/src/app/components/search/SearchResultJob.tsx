import { fr } from "@codegouvfr/react-dsfr";
import DOMPurify from "dompurify";
import type { ReactNode } from "react";
import { ContentCard, LabelContent } from "react-design-system";
import {
  makeAppellationInformationUrl,
  makeNafClassInformationUrl,
  type OfferAppellationDto,
  type OfferDto,
} from "shared";
import { specialConditionContents } from "src/app/contents/forms/establishment/formEstablishment";
import { searchResultContent } from "src/app/contents/search/content";
import { addLineBreakOnNewLines } from "src/app/utils/html.utils";
import { useStyles } from "tss-react/dsfr";
import type { SearchResultDomIds } from "./searchResult.helpers";

type SearchResultJobProps = {
  searchResult: OfferDto;
  asAccordion: boolean;
  searchResultIds: SearchResultDomIds;
};

type JobInformationLink = {
  id: string;
  label: string;
  href: string;
};

const getSingleAppellation = ({
  appellations,
}: OfferDto): OfferAppellationDto | undefined =>
  appellations.length === 1 ? appellations[0] : undefined;

export const SearchResultJob = ({
  searchResult,
  asAccordion,
  searchResultIds,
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
  const singleAppellation = getSingleAppellation(searchResult);
  const immersionActivities = singleAppellation?.immersionActivities;
  const specialConditions =
    singleAppellation?.specialConditions?.conditions ?? [];
  const hasJobDetails = !!immersionActivities || specialConditions.length > 0;
  const immersionActivitiesSection = hasJobDetails ? (
    <>
      {immersionActivities && (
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
      )}
      {specialConditions.length > 0 && (
        <>
          <h3
            className={fr.cx(
              "fr-text--md",
              "fr-mb-1w",
              !!immersionActivities && "fr-mt-2w",
            )}
          >
            {searchResultContent.job.specialConditionsTitle}
          </h3>
          <ul className={fr.cx("fr-raw-list", "fr-grid-row", "fr-m-n1v")}>
            {specialConditions.map(({ kind, description }, index) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: conditions have no stable id and can share the same kind
                key={index}
                className={fr.cx("fr-col-12", "fr-col-sm-6", "fr-p-1v")}
              >
                <LabelContent
                  label={specialConditionContents[kind].label}
                  content={description}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  ) : null;

  if (asAccordion)
    return (
      <ContentCard title={title} accordionId={searchResultIds.jobAccordion}>
        {immersionActivitiesSection}
        <ul
          className={fr.cx(
            "fr-raw-list",
            immersionActivitiesSection && "fr-mt-2w",
          )}
        >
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
    </ContentCard>
  );
};
