import type { MigrationBuilder } from "node-pg-migrate";

const engagedNetworkColumnName =
  "Appartenance Réseau « Les entreprises s’engagent »";

export async function up(pgm: MigrationBuilder): Promise<void> {
  replaceEstablishmentViews(pgm, false);
  replaceConventionsErroredView(pgm, false);
  dropObsoleteColumns(pgm);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  restoreObsoleteColumns(pgm);
  replaceEstablishmentViews(pgm, true);
  replaceConventionsErroredView(pgm, true);
}

const dropObsoleteColumns = (pgm: MigrationBuilder): void => {
  pgm.dropColumn("actors", "old__phone");
  pgm.dropColumn("agencies", "old__phone_number");
  pgm.dropColumn("api_consumers", "old__contact_phone");
  pgm.dropColumn("discussions", "old__potential_beneficiary_phone");
  pgm.dropColumn("establishments__users", "old__phone");
  pgm.dropColumn("short_links", "old__single_use");
  pgm.dropColumn("establishments", "__old_is_commited");
};

const restoreObsoleteColumns = (pgm: MigrationBuilder): void => {
  pgm.addColumn("actors", {
    old__phone: { type: "text" },
  });
  pgm.addColumn("agencies", {
    old__phone_number: { type: "varchar(20)" },
  });
  pgm.addColumn("api_consumers", {
    old__contact_phone: { type: "text" },
  });
  pgm.addColumn("discussions", {
    old__potential_beneficiary_phone: { type: "text" },
  });
  pgm.addColumn("establishments__users", {
    old__phone: { type: "varchar(255)" },
  });
  pgm.addColumn("short_links", {
    old__single_use: { type: "boolean", notNull: true, default: false },
  });
  pgm.addColumn("establishments", {
    __old_is_commited: { type: "boolean" },
  });
};

const replaceConventionsErroredView = (
  pgm: MigrationBuilder,
  useObsoletePhoneColumn: boolean,
): void => {
  pgm.dropView("view_conventions_errored");
  pgm.createView(
    "view_conventions_errored",
    {},
    `
WITH ranked_errors AS (
  SELECT se.id,
    se.service_name,
    se.subscriber_error_feedback,
    se.request_params AS params,
    se.occurred_at,
    se.handled_by_agency,
    row_number() OVER (
      PARTITION BY (se.request_params ->> 'conventionId'::text)
      ORDER BY se.occurred_at DESC
    ) AS rn
  FROM broadcast_feedbacks se
)
SELECT c.id,
  re.subscriber_error_feedback ->> 'message'::text AS message,
  a.name AS "Structure",
  a.id AS "Id Structure",
  a.department_code AS "Département de l'agence",
  a.kind AS "Type d'agence",
  c.date_submission AS "Date de la demande",
  c.date_validation AS "Date de validation",
  c.status AS "Statut",
  c.date_start AS "Date de début",
  c.date_end AS "Date de fin",
  c.immersion_objective AS "Objectif de l'immersion",
  pad.libelle_appellation_long AS "Métier observé",
  (c.schedule -> 'totalHours'::text)::numeric AS "Total heures d'immersion",
  CASE
    WHEN b.signed_at IS NOT NULL THEN 'Oui'::text
    ELSE 'Non'::text
  END AS "Accepté par le bénéficiaire",
  concat(b.first_name, ' ', b.last_name) AS "Bénéficiaire",
  b.email AS "Email bénéficiaire",
  ${
    useObsoletePhoneColumn ? "b.old__phone" : "pn.phone_number::text"
  } AS "Téléphone bénéficiaire",
  (b.extra_fields ->> 'birthdate'::text)::timestamp with time zone AS "Date de naissance du bénéficiaire",
  c.siret AS "Siret",
  re.handled_by_agency AS "Traité",
  re.occurred_at
FROM ranked_errors re
  LEFT JOIN conventions c ON c.id = ((re.params ->> 'conventionId'::text)::uuid)
  LEFT JOIN agencies a ON a.id = c.agency_id
  LEFT JOIN public_appellations_data pad ON pad.ogr_appellation = c.immersion_appellation
  LEFT JOIN actors b ON c.beneficiary_id = b.id
  ${useObsoletePhoneColumn ? "" : "LEFT JOIN phone_numbers pn ON pn.id = b.phone_id"}
WHERE re.rn = 1;
`,
  );
};

const replaceEstablishmentViews = (
  pgm: MigrationBuilder,
  includeEngagedNetwork: boolean,
): void => {
  pgm.dropMaterializedView("view_establishments_with_aggregated_offers");
  pgm.dropMaterializedView("view_establishments_with_flatten_offers");
  pgm.dropMaterializedView("view_establishments");

  const engagedNetworkExpression = includeEngagedNetwork
    ? `
        CASE
            WHEN e.__old_is_commited THEN 'Oui'::text
            ELSE 'Non déclaré'::text
        END AS "${engagedNetworkColumnName}",`
    : "";
  const engagedNetworkSelection = includeEngagedNetwork
    ? `
    view_establishments."${engagedNetworkColumnName}",`
    : "";

  pgm.createMaterializedView(
    "view_establishments",
    {},
    `
WITH count_conventions_by_siret AS (
         SELECT conventions.siret,
            count(*) AS count
           FROM conventions
          WHERE conventions.status::text = 'ACCEPTED_BY_VALIDATOR'::text
          GROUP BY conventions.siret
        ), count_contact_requests_by_siret AS (
         SELECT DISTINCT count(discussions.siret) AS count,
            discussions.siret
           FROM discussions
          GROUP BY discussions.siret
        )
 SELECT DISTINCT e.created_at AS "Date de référencement",
    e.update_date AS "Date de mise à jour",
    e.siret AS "Siret",
    e.name AS "Raison Sociale",
    e.customized_name AS "Enseigne",
    loc.street_number_and_address AS "Adresse",
    loc.post_code AS "Code Postal",
    loc.city AS "Ville",
    sdr.department_name AS "Département",
    sdr.region_name AS "Région",
    e.naf_code AS "NAF",
    pnc.class_id AS "Id Classe NAF",
    pnc.class_label AS "Classe NAF",
    pnc.group_id AS "Id Groupe NAF",
    pnc.group_label AS "Groupe NAF",
    pnc.division_id AS "Id Division NAF",
    pnc.division_label AS "Division NAF",
    pnc.section_id AS "Id Section NAF",
    pnc.section_label AS "Section NAF",
    e.number_employees AS "Nombre d’employés",
        CASE
            WHEN e.contact_mode = 'PHONE'::contact_mode THEN 'Téléphone'::text
            WHEN e.contact_mode = 'IN_PERSON'::contact_mode THEN 'En personne'::text
            ELSE 'Email'::text
        END AS "Mode de contact",${engagedNetworkExpression}
        CASE
            WHEN e.fit_for_disabled_workers = 'yes-declared-only'::fit_for_disabled_workers_enum THEN 'Oui - déclaré uniquement'::text
            WHEN e.fit_for_disabled_workers = 'yes-ft-certified'::fit_for_disabled_workers_enum THEN 'Oui - certifié par FT'::text
            ELSE 'Non'::text
        END AS "Accueil les personnes en situation de handicap",
        CASE
            WHEN e.is_max_discussions_for_period_reached THEN 'Oui'::text
            ELSE 'Non'::text
        END AS "Visible",
        CASE
            WHEN e.is_open THEN 'Oui'::text
            ELSE 'Non'::text
        END AS "Entreprise ouverte",
    e.source_provider AS "Origine",
    COALESCE(count_rel.count, 0::bigint) AS "Nombre de mise en relation pour cette entreprise",
    COALESCE(count_conv.count, 0::bigint) AS "Nombre de convention validée pour cette entreprise"
   FROM establishments e
     LEFT JOIN establishments__users eu ON e.siret = eu.siret
     LEFT JOIN view_siret_with_department_region sdr ON sdr.siret = e.siret
     LEFT JOIN public_naf_classes_2008_old pnc ON pnc.class_id::text = regexp_replace(e.naf_code::text, '(\\d{2})(\\d{2}).*'::text, '\\1.\\2'::text)
     LEFT JOIN count_contact_requests_by_siret count_rel ON count_rel.siret = e.siret
     LEFT JOIN count_conventions_by_siret count_conv ON count_conv.siret = e.siret
     LEFT JOIN establishments_location_infos loc ON loc.establishment_siret = e.siret;
`,
  );

  pgm.createMaterializedView(
    "view_establishments_with_flatten_offers",
    {},
    `
WITH offers_by_siret AS (
  SELECT
    e.siret,
    pad.libelle_appellation_long AS appelation_labels,
    pad.code_rome AS rome_code
  FROM establishments e
  LEFT JOIN immersion_offers io_1 ON io_1.siret = e.siret
  LEFT JOIN public_appellations_data pad ON pad.ogr_appellation = io_1.appellation_code
)
 SELECT view_establishments."Date de référencement",
    view_establishments."Date de mise à jour",
    view_establishments."Siret",
    view_establishments."Raison Sociale",
    view_establishments."Enseigne",
    view_establishments."Adresse",
    view_establishments."Code Postal",
    view_establishments."Ville",
    view_establishments."Département",
    view_establishments."Région",
    view_establishments."NAF",
    view_establishments."Id Classe NAF",
    view_establishments."Classe NAF",
    view_establishments."Id Groupe NAF",
    view_establishments."Groupe NAF",
    view_establishments."Id Division NAF",
    view_establishments."Division NAF",
    view_establishments."Id Section NAF",
    view_establishments."Section NAF",
    view_establishments."Nombre d’employés",
    view_establishments."Mode de contact",${engagedNetworkSelection}
    view_establishments."Accueil les personnes en situation de handicap",
    view_establishments."Visible",
    view_establishments."Origine",
    view_establishments."Nombre de mise en relation pour cette entreprise",
    view_establishments."Nombre de convention validée pour cette entreprise",
    io.rome_code AS "Code Métier",
    io.appelation_labels AS "Métier"
   FROM view_establishments
     LEFT JOIN offers_by_siret io ON io.siret = view_establishments."Siret";
`,
  );

  pgm.createMaterializedView(
    "view_establishments_with_aggregated_offers",
    {},
    `
WITH offers_by_siret AS (
  SELECT
    e.siret,
    array_agg(pad.libelle_appellation_long) AS appelation_labels,
    array_agg(pad.code_rome) AS rome_codes
  FROM establishments e
  LEFT JOIN immersion_offers io_1 ON io_1.siret = e.siret
  LEFT JOIN public_appellations_data pad ON pad.ogr_appellation = io_1.appellation_code
  GROUP BY e.siret
)
 SELECT view_establishments."Date de référencement",
    view_establishments."Date de mise à jour",
    view_establishments."Siret",
    view_establishments."Raison Sociale",
    view_establishments."Enseigne",
    view_establishments."Adresse",
    view_establishments."Code Postal",
    view_establishments."Ville",
    view_establishments."Département",
    view_establishments."Région",
    view_establishments."NAF",
    view_establishments."Id Classe NAF",
    view_establishments."Classe NAF",
    view_establishments."Id Groupe NAF",
    view_establishments."Groupe NAF",
    view_establishments."Id Division NAF",
    view_establishments."Division NAF",
    view_establishments."Id Section NAF",
    view_establishments."Section NAF",
    view_establishments."Nombre d’employés",
    view_establishments."Mode de contact",${engagedNetworkSelection}
    view_establishments."Accueil les personnes en situation de handicap",
    view_establishments."Visible",
    view_establishments."Origine",
    view_establishments."Nombre de mise en relation pour cette entreprise",
    view_establishments."Nombre de convention validée pour cette entreprise",
    io.rome_codes AS "Codes Métier",
    io.appelation_labels AS "Métiers"
   FROM view_establishments
     LEFT JOIN offers_by_siret io ON io.siret = view_establishments."Siret";
`,
  );
};
