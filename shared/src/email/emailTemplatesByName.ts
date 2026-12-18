import { parseISO } from "date-fns";
import { createTemplatesByName, type EmailBlock } from "html-templates";
import {
  type AbsoluteUrl,
  immersionFacileHelpdeskRootUrl,
} from "../AbsoluteUrl";
import {
  type ConventionId,
  type InternshipKind,
  labelsForImmersionObjective,
} from "../convention/convention.dto";
import type { ConventionDraftId } from "../convention/conventionDraftId";
import type {
  DiscussionExchangeForbiddenParams,
  DiscussionExchangeForbiddenReason,
  ExchangeRole,
} from "../discussion/discussion.dto";
import { labelsForContactLevelOfEducation } from "../discussion/discussion.dto";
import { isDiscussionExchangeForbiddenParamsWithRequestEstablishmentRegistrationUrl } from "../discussion/discussion.schema";
import { getDisplayedBusinessName } from "../establishment/establishment.utils";
import type { PhoneNumber } from "../phone/phone.dto";
import { isValidMobilePhone } from "../phone/phone.schema";
import type { AgencyRole } from "../role/role.dto";
import { titleByRole } from "../role/role.utils";
import { frontRoutes, makeRouteAbsoluteUrl } from "../routes/routes";
import type { Firstname, Lastname } from "../user/user.dto";
import { filterNotFalsy } from "../utils";
import { displayEmergencyContactInfos } from "../utils/beneficiary";
import {
  isStringDate,
  toDisplayedDate,
  toDisplayedParisTime,
} from "../utils/date";
import { OTP_CHALLENGE_DURATION_IN_MINUTES } from "../utils/durations";
import {
  getFormattedFirstnameAndLastname,
  joinWithCommasAnd,
} from "../utils/string";
import { advices } from "./advices";
import type { EmailParamsByEmailType } from "./EmailParamsByEmailType";
import { emailAttachements } from "./email.content";
import type { Email } from "./email.dto";
import {
  immersionFacileContactEmail,
  immersionFacileDelegationEmail,
} from "./knownEmailsAddresses";

const defaultSignature = (internshipKind?: InternshipKind) =>
  internshipKind === "mini-stage-cci"
    ? `
    Bonne journée, 
    L’équipe de votre Chambre consulaire.
    `
    : `
    Bonne journée,
    L'équipe Immersion Facilitée
    `;

const displayDate = (date: string) =>
  isStringDate(date)
    ? toDisplayedDate({ date: new Date(date) })
    : "DATE INVALIDE";

// to add a new EmailType, or changes the params of one, edit first EmailParamsByEmailType and let types guide you
export const emailTemplatesByName =
  createTemplatesByName<EmailParamsByEmailType>({
    AGENCY_ADMIN_NEW_USERS_TO_REVIEW_NOTIFICATION: {
      niceName: "Espace prescripteurs - Demande de rattachement",
      tags: [
        "template:espacePrescripteur_demandeDeRattachement",
        "theme:espacePrescripteur",
        "acteur:prescripteur",
        "role:admin",
      ],
      createEmailVariables: ({
        firstName,
        lastName,
        agencies,
        immersionBaseUrl,
      }) => ({
        subject:
          "Immersion Facilitée - Des demandes de rattachement en attente pour vos organismes",
        greetings: `Bonjour ${getFormattedFirstnameAndLastname({ firstname: firstName, lastname: lastName })},`,
        blocks: [
          {
            kind: "paragraph",
            content: `Vous avez des utilisateurs en attente de rattachement sur Immersion Facilitée.

        <strong>Récapitulatif des demandes en attente</strong> :`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: agencies.map(
              (agency) =>
                `<strong>${agency.agencyName}</strong> : ${agency.numberOfUsersToReview} demande${agency.numberOfUsersToReview > 1 ? "s" : ""}`,
            ),
          },
          {
            kind: "paragraph",
            content:
              "En validant ces demandes, vous permettez à vos collaborateurs d’accéder aux conventions et aux statistiques de vos organismes.",
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Accéder à mon espace",
            url: makeRouteAbsoluteUrl({
              route: frontRoutes.agencyDashboardAgencies(),
              baseUrl: immersionBaseUrl,
            }),
            marginBottom: "lg",
          },
          {
            kind: "highlight",
            content: `Besoin d'aide ? Consultez notre guide : <a href='${immersionFacileHelpdeskRootUrl}/article/administrateur-comment-gerer-les-acces-a-lespace-prescripteur-de-vos-collaborateurs-1cdg4de/' target='_blank'>Administrateur - Comment gérer les accès à l'espace prescripteur de vos collaborateurs</a>`,
          },
          {
            kind: "paragraph",
            content: `Ce récapitulatif vous est envoyé chaque matin tant que des demandes nécessitent votre action.
        `,
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    AGENCY_DELEGATION_CONVENTION_EXPIRED: {
      niceName:
        "Espace prescripteur - Prescripteurs - Expiration convention de délégation",
      tags: [
        "template:expirationConventionDelegation",
        "theme:espacePrescripteur",
        "acteur:prescripteur",
        "role:admin",
        "role:valideur",
        "role:preValideur",
        "role:lecteur",
      ],
      createEmailVariables: ({
        agencyName,
        delegationAgencyName,
        delegationAgencyKind,
      }) => ({
        subject:
          "Action requise : Fermeture de votre accès à Immersion Facilitée (Convention expirée)",
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `
      Votre convention de délégation, vous autorisant à prescrire des immersions professionnelles (PMSMP) avec <strong>${agencyName}</strong>, est arrivée à échéance.

      À ce jour, nous n'avons pas reçu de nouvelle convention en cours de validité. Par conséquent, votre accès à la plateforme Immersion Facilitée est désormais suspendu.

      <strong>Comment réactiver votre accès ?</strong>`,
          },
          {
            kind: "paragraph",
            content: `<strong>Vous avez votre nouvelle convention</strong>
      Transmettez-nous le document immédiatement à l'adresse : <a href="mailto:${immersionFacileDelegationEmail}" target="_blank">${immersionFacileDelegationEmail}</a>. Votre référencement sera réactivé dès sa réception.`,
          },
          {
            kind: "paragraph",
            content: `<strong>Vous devez encore en faire la demande</strong>
      Adressez-vous directement à votre prescripteur de droit : <strong>${delegationAgencyName}</strong>.`,
            marginBottom:
              delegationAgencyKind === "france-travail" ? "sm" : "md",
          },
          ...(delegationAgencyKind === "france-travail"
            ? [
                {
                  kind: "list",
                  items: [
                    `Pour France Travail : utilisez ce formulaire pour obtenir le bon interlocuteur : <a href="https://tally.so/r/w7WM49" target="_blank">https://tally.so/r/w7WM49</a>`,
                  ],
                } satisfies EmailBlock,
              ]
            : []),
          {
            kind: "paragraph",
            content: `Notre équipe est à votre disposition pour vous accompagner dans cette démarche.
      N'hésitez pas à nous contacter à l'adresse : <a href="mailto:${immersionFacileContactEmail}" target="_blank">${immersionFacileContactEmail}</a>`,
          },
        ],
        signature: `
      Bien cordialement,
      L'équipe Immersion Facilitée
    `,
      }),
    },
    AGENCY_DELEGATION_CONVENTION_EXPIRING_SOON: {
      niceName:
        "Espace prescripteur - Prescripteurs - Expiration prochaine de convention de délégation",
      tags: [
        "template:expirationProchaineConventionDelegation",
        "theme:espacePrescripteur",
        "acteur:prescripteur",
        "role:admin",
        "role:valideur",
        "role:preValideur",
        "role:lecteur",
      ],
      createEmailVariables: ({
        agencyName,
        delegationEndDate,
        delegationAgencyName,
      }) => {
        const displayedDelegationEndDate = toDisplayedDate({
          date: new Date(delegationEndDate),
          withHours: false,
        });

        return {
          subject: `🚨 Renouvellement de votre convention de délégation avant fermeture de votre structure le ${displayedDelegationEndDate}`,
          greetings: "Bonjour,",
          blocks: [
            {
              kind: "paragraph",
              content: `
      Votre structure <strong>${agencyName}</strong> bénéficie actuellement d'une convention de délégation délivrée par <strong>${delegationAgencyName}</strong>, vous permettant de prescrire des immersions professionnelles (PMSMP).

      Cette convention arrive à échéance le <strong>${displayedDelegationEndDate}</strong>.

      Afin de maintenir votre référencement sur la plateforme Immersion Facilitée, merci de nous transmettre votre nouvelle convention avant cette date.

      <strong>Deux situations possibles :</strong>`,
            },
            {
              kind: "paragraph",
              content: `<strong>Vous avez déjà votre nouvelle convention</strong>
          Envoyez-nous le document dès maintenant à l'adresse suivante : <a href="mailto:${immersionFacileDelegationEmail}" target="_blank">${immersionFacileDelegationEmail}</a>`,
            },
            {
              kind: "paragraph",
              content: `<strong>Vous n'avez pas encore la nouvelle convention</strong>
          Faites-en la demande dès que possible auprès du prescripteur de droit qui vous a délivré la première.`,
              marginBottom: "sm",
            },
            {
              kind: "list",
              items: [
                `Pour une demande auprès de France Travail, vous pouvez utiliser ce formulaire pour obtenir le bon interlocuteur : <a href="https://tally.so/r/w7WM49" target="_blank">https://tally.so/r/w7WM49</a>`,
                "Besoin d'un modèle ? Un exemplaire standard est joint à cet email à titre indicatif.",
              ],
            },
            {
              kind: "paragraph",
              content: `<strong>Que se passe-t-il si la date est dépassée ?</strong>

      Sans réception d'un document en cours de validité nous serons contraints de suspendre votre référencement le <strong>${displayedDelegationEndDate}</strong>. Il pourra bien sûr être réactivé dès réception de la nouvelle convention !

      Nous vous remercions et restons à votre disposition pour toute question à l'adresse <a href="mailto:${immersionFacileContactEmail}" target="_blank">${immersionFacileContactEmail}</a>`,
            },
          ],
          signature: `
      Bien cordialement,
      L'équipe Immersion Facilitée
    `,
        };
      },
    },
    AGENCY_DELEGATION_CONTACT_INFORMATION: {
      niceName: "Délégation - Information de contact DR",
      tags: [
        "template:délégationInfosContactDR", // pas top comme tag
        "theme:espacePrescripteur",
        "acteur:prescripteur",
        "role:utilisateurInitiateur", // ou bien initiateur ? C'est le champ email du form Tally,
      ],
      createEmailVariables: ({ delegationProviderMail }) => ({
        subject:
          "Envoyez la demande de délégation à votre Direction régionale France Travail !",
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `
        Vous souhaitez solliciter France Travail pour bénéficier d’une convention de délégation.

        Avant d’effectuer votre demande, vous devez vous avoir pris connaissance des <a href="https://travail-emploi.gouv.fr/les-periodes-de-mise-en-situation-en-milieu-professionnel-pmsmp#anchor-navigation-768" target="_blank">obligations légales</a>, notamment celles liées :`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "à la cotisation à l’URSSAF pour le risque AT/MP",
              "à l’assurance pour les périodes d’immersion",
            ],
          },
          {
            kind: "paragraph",
            content:
              "<strong>Pour finaliser votre demande, vous devez :</strong>",
            marginBottom: "sm",
          },
          {
            kind: "list",
            numbered: true,
            items: [
              "Copier les éléments ci-dessous",
              "Les compléter",
              `Les envoyer à ${delegationProviderMail}`,
            ],
          },
          {
            kind: "paragraph",
            content: `Si vous n’avez pas de réponse sous trois semaines, merci de nous en informer à l’adresse suivante : <a href="mailto:delegation@immersion-facile.beta.gouv.fr" target="_blank">delegation@immersion-facile.beta.gouv.fr</a>`,
          },
          { kind: "divider" },
          {
            kind: "paragraph",
            content:
              "<em>Éléments à copier ci dessous (mail type à envoyer à la Direction Régionale)</em>",
          },
          { kind: "divider" },
          {
            kind: "paragraph",
            content: `
        Bonjour,

        Ma structure souhaite bénéficier d’une convention de délégation afin de pouvoir prescrire des immersions (PMSMP).

        Vous trouverez ci-dessous les informations nécessaires au traitement de ma demande :`,
          },
          {
            kind: "paragraph",
            content: "<strong>Informations légales de ma structure</strong>",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "SIRET :",
              "Nom de la structure :",
              "Adresse :",
              "Nom et prénom de la personne représentant la structure :",
              "Adresse mail de(s) personne(s) à contacter pour établir la convention de délégation :",
              "Numéro de téléphone à joindre en cas de besoin :",
              "Cette demande est-elle effectuée dans le cadre d’un marché de prestations ? (Oui / Non)",
            ],
          },
          {
            kind: "paragraph",
            content: "<strong>Informations concernant les immersions</strong>",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "Descriptif du public qui sera concerné par les immersions",
              "Le territoire concerné par la demande (périmètre géographique)",
              "Estimation du nombre d’immersions prévues sur une année",
            ],
          },
          {
            kind: "paragraph",
            content: "<strong>Informations complémentaires</strong>",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "Je confirme que ma structure va cotiser au risque AT/MP : (Oui / Non)",
              "Je confirme que ma structure est assurée pour couvrir les périodes d’immersion : (Oui / Non)",
            ],
          },
          { kind: "paragraph", content: "Cordialement," },
          { kind: "divider" },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    AGENCY_FIRST_REMINDER: {
      niceName: "Convention - Premier rappel de validation à l'agence",
      tags: [
        "template:relance vérification manquante",
        "theme:convention",
        "acteur:prescripteur",
        "role:valideur",
        "role:preValideur",
      ],
      createEmailVariables: ({
        manageConventionLink,
        agencyReferentName,
        agencyName,
        beneficiaryFirstName,
        beneficiaryLastName,
        businessName,
        conventionId,
        dateEnd,
        dateStart,
      }) => ({
        subject:
          "RAPPEL - Une demande de convention d'immersion démarrant d'ici 3 jours ouvrés doit être vérifiée",
        greetings: greetingsWithConventionId(conventionId),
        blocks: [
          {
            kind: "paragraph",
            content:
              "Merci de ne pas oublier de traiter la demande de convention d'immersion qui concerne :",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              `<strong>Bénéficiaire :</strong> ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })}`,
              ...(agencyReferentName
                ? [`<strong>Conseiller :</strong> ${agencyReferentName}`]
                : []),
              `<strong>Entreprise :</strong> ${businessName}`,
              `<strong>Structure d'accompagnement :</strong> ${agencyName}`,
              `<strong>Dates de l'immersion :</strong> du ${dateStart} au ${dateEnd}`,
            ],
          },
          {
            kind: "paragraph",
            content:
              "Cette demande d'immersion a bien été signée par le bénéficiaire et l'entreprise d'accueil.",
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Voir la convention",
            url: manageConventionLink,
            marginBottom: "lg",
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    AGENCY_HAS_BEEN_PUT_ON_HOLD: {
      niceName:
        "Suppression compte - Prescripteur - Absence d’admin ou de validateur",
      tags: [
        "template:suppressionCompte_absenceAdminOuValidateur",
        "theme:espacePrescripteur",
        "acteur:prescripteur",
        "role:contact",
        "role:preValideur",
        "role:lecteur",
      ],
      createEmailVariables: ({ agencyName }) => ({
        subject:
          "Votre agence est temporairement mise en attente sur Immersion Facilitée",
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `Suite à une vérification automatique, ${agencyName} a été mise en attente sur Immersion Facilitée.
        
        <strong>Pourquoi ?</strong>
        Le compte administrateur de l’agence n’était plus actif depuis longtemps et aucun utilisateur avec le rôle de validateur n’est actuellement actif dans l’agence. Dans cette situation, l’agence ne peut plus gérer correctement ses conventions.

        <strong>Quelle est la conséquence ?</strong>
        Certaines actions sont temporairement bloquées (ex. validation de conventions).

        <strong>Que faire maintenant ?</strong>
        Pour réactiver votre structure, il est nécessaire qu’un utilisateur actif dispose du rôle de validateur ou administrateur.
        Contactez notre support en désignant le nom, prénom, fonction et numéro de téléphone de la personne qui prendra ce rôle.
        `,
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Contacter le support Immersion Facilitée",
            url: immersionFacileHelpdeskRootUrl,
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: `
      Nous restons disponibles pour vous accompagner.
      `,
          },
        ],
        signature: `
      Bien cordialement,
      L’équipe Immersion Facilitée
      `,
      }),
    },
    AGENCY_LAST_REMINDER: {
      niceName: "Convention - Dernier rappel de validation à l'agence",
      tags: [
        "template:relance vérification manquante",
        "theme:convention",
        "acteur:prescripteur",
        "role:valideur",
        "role:preValideur",
      ],
      createEmailVariables: ({
        manageConventionLink,
        agencyReferentName,
        beneficiaryFirstName,
        beneficiaryLastName,
        businessName,
        conventionId,
      }) => ({
        subject:
          "RAPPEL URGENT - Une demande de convention d'immersion démarrant demain doit être vérifiée",
        greetings: greetingsWithConventionId(conventionId),
        blocks: [
          {
            kind: "paragraph",
            content: `
      L'immersion demandée par <strong>${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })}</strong> au sein de l'entreprise <strong>${businessName}</strong> doit démarrer demain.
      ${
        agencyReferentName
          ? `
        <strong>Conseiller :</strong> ${agencyReferentName}
        `
          : ""
      }
      Nous vous remercions d'examiner rapidement la demande de convention qui vous a été envoyée afin que votre décision soit transmise au bénéficiaire et à l'entreprise.`,
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Voir la convention",
            url: manageConventionLink,
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: `
      Pour rappel, nous vous transmettons tous les renseignements nécessaires pour examiner la demande. Si vous la validez, la convention est automatiquement établie.
      `,
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    AGENCY_OF_TYPE_OTHER_ADDED: {
      niceName: "Délégation - Agence de type autre ajoutée",
      tags: [
        "template:Agence de type autre ajoutée",
        "theme:espacePrescripteur",
        "acteur:prescripteur",
        "role:preValideur",
        "role:valideur",
      ],
      createEmailVariables: ({ agencyLogoUrl, agencyName }) => ({
        subject: "Immersion Facilitée - Votre structure a été activée",
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `Vous recevez cet email suite à votre demande de référencement sur le site Immersion Facilitée. 
        Afin de finaliser le référencement de votre structure ${agencyName}, 
        envoyez-nous votre convention de délégation au format pdf à l'adresse : <a href="mailto:${immersionFacileDelegationEmail}" target="_blank">${immersionFacileDelegationEmail}</a> 
        `,
          },
          {
            kind: "highlight",
            content:
              "Attention : votre structure ne sera activée qu'à la réception de la convention de délégation ! ",
          },
        ],
        signature: defaultSignature("immersion"),
        agencyLogoUrl,
      }),
    },
    AGENCY_REGISTRATION_REQUEST_CONFIRMATION: {
      niceName:
        "Espace prescripteur - Prescripteurs - Confirmation Demande Rattachement",
      tags: [
        "template:confirmationDemandeRattachement",
        "theme:espacePrescripteur",
        "acteur:prescripteur",
        "role:utilisateurInitiateur",
      ],
      createEmailVariables: ({ agencies, immersionBaseUrl }) => {
        const isPlural = agencies.length > 1;
        const agenciesItems = agencies.map(({ agencyName, adminEmails }) => {
          const agencyStatus =
            adminEmails.length > 0
              ? `demande transmise à : ${joinWithCommasAnd(adminEmails)}`
              : `aucun administrateur n'a été défini pour cet organisme, veuillez <a href=${immersionFacileHelpdeskRootUrl} target="_blank">contacter le support</a>.`;
          return `<strong>${agencyName}</strong> : ${agencyStatus}`;
        });

        return {
          subject: "Confirmation de votre demande de rattachement",
          greetings: "Bonjour,",
          blocks: [
            {
              kind: "paragraph",
              content: `Nous vous confirmons que votre demande de rattachement à ${
                isPlural ? "de nouveaux organismes" : "un nouvel organisme"
              } a bien été enregistrée.

        Votre demande va être étudiée prochainement par les administrateurs concernés.

        <strong>Pour votre information, voici les personnes en charge de valider vos accès :</strong>`,
              marginBottom: "sm",
            },
            {
              kind: "list",
              items: agenciesItems,
            },
            {
              kind: "paragraph",
              content: `Vous recevrez un e-mail dès qu'une décision sera prise pour ${
                isPlural ? "chacune de vos demandes" : "votre demande"
              }.`,
              marginBottom: "lg",
            },
            {
              kind: "button",
              label: isPlural ? "Suivre mes demandes" : "Suivre ma demande",
              url: makeRouteAbsoluteUrl({
                route: frontRoutes.agencyDashboardAgencies(),
                baseUrl: immersionBaseUrl,
              }),
              marginBottom: "lg",
            },
            {
              kind: "paragraph",
              content: `Pour toute question n'hésitez pas à nous contacter via le <a href=${immersionFacileHelpdeskRootUrl} target="_blank">support d’Immersion Facilitée</a>.
        `,
            },
          ],
          signature: defaultSignature("immersion"),
        };
      },
    },
    ARCHIVED_CONVENTION_REQUEST_RECEIVED: {
      niceName: "Convention - Demande archivée accusé de réception",
      tags: [
        "template:demandeArchiveAccuseReception",
        "theme:convention",
        "role:utilisateurInitiateur",
      ],
      createEmailVariables: ({ archivedConventionRequestId }) => ({
        subject: "Nous avons bien reçu votre demande de convention archivée",
        greetings: `<strong>Identifiant de la demande d'accès à une convention archivée : ${archivedConventionRequestId}</strong>`,
        blocks: [
          {
            kind: "paragraph",
            content: `
          Bonjour,

          Nous vous confirmons la bonne réception de votre demande d'accès à une convention d'immersion archivée.

          <strong>Que va-t-il se passer ensuite ?</strong>`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "Notre équipe va examiner votre demande (motif et informations fournies) pour s'assurer que nous pouvons vous transmettre ces documents de manière légitime.",
              "Si votre demande est validée, la convention ainsi que le bilan d'immersion vous seront envoyés directement par email d'ici quelques jours.",
            ],
          },
          {
            kind: "paragraph",
            content: `
          Si nous avons besoin d'informations complémentaires pour retrouver votre convention, nous vous contacterons à cette adresse.

          Vous n'avez aucune autre action à réaliser pour le moment.
        `,
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    AGENCY_WAS_ACTIVATED: {
      niceName: "Espace prescripteur - Admin agence - Agence activée",
      tags: [
        "template:agenceActivee",
        "theme:espacePrescripteur",
        "acteur:prescripteur",
        "role:preValideur",
        "role:valideur",
      ],
      createEmailVariables: ({
        agencyLogoUrl,
        agencyName,
        agencyDashboardUrl,
        refersToOtherAgency,
        agencyReferdToName,
      }) => ({
        subject: "Immersion Facilitée - Votre structure a été activée",
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `<strong>Votre ${
              refersToOtherAgency
                ? `structure d'accompagnement`
                : "organisme prescripteur"
            } ${agencyName} est activée sur Immersion facilitée !</strong> 

        Vous pouvez dès à présent ${refersToOtherAgency ? "pré-valider" : "valider"} les conventions dématérialisées sur Immersion Facilitée.

        ${
          refersToOtherAgency
            ? `Elles seront ensuite validée par ${agencyReferdToName}.`
            : ""
        }`,
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Accèder à mon espace",
            url: agencyDashboardUrl,
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content:
              "<strong>Maîtrisez rapidement l’utilisation du site en 2 temps :</strong>",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              `<strong>Pour les responsables de votre structure</strong> :
              <a href="${immersionFacileHelpdeskRootUrl}/article/administrateur-gerer-votre-organisme-sbjao/" target="_blank">Un article d'aide pour paramétrer votre compte</a>
              (une vidéo est disponible à la fin de l'article, mettez le son)`,
              `<strong>Pour l'ensemble de vos collaborateurs</strong> :
              <a href="https://app.livestorm.co/immersion-facilitee/prescripteurs-et-structures-daccompagnement-decouvrir-immersion-facilitee" target="_blank">Un temps de présentation de toutes les fonctionnalités du site</a>
              (30 minutes de présentation et 30 minutes pour poser les questions)`,
            ],
          },
          {
            kind: "paragraph",
            content: `N'hésitez pas à leur partager ce lien :
        <a href="https://app.livestorm.co/immersion-facilitee/prescripteurs-et-structures-daccompagnement-decouvrir-immersion-facilitee" target="_blank">https://app.livestorm.co/immersion-facilitee/prescripteurs-et-structures-daccompagnement-decouvrir-immersion-facilitee</a>

        Si aucune date ne vous convient, inscrivez-vous et nous vous enverrons le replay.

        Pour toute question n'hésitez pas à nous contacter via le
        <a href=${immersionFacileHelpdeskRootUrl} target="_blank">
          support d’Immersion Facilitée
        </a>.

        `,
          },
        ],
        signature: defaultSignature("immersion"),

        agencyLogoUrl,

        attachmentUrls: [emailAttachements.memoAgencyRolesAndRisks],
      }),
    },
    AGENCY_WAS_REJECTED: {
      niceName: "Agence - Refusée",
      tags: [
        "template:rejet prescripteur",
        "theme:espacePrescripteur",
        "acteur:prescripteur",
        "role:admin",
        "role:preValideur",
        "role:valideur",
        "role:lecteur",
      ],
      createEmailVariables: ({ agencyName, statusJustification }) => ({
        subject: `Rejet de ${agencyName} comme structure prescriptrice`,
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `La demande d'activation de : ${agencyName} sur Immersion Facilitée comme prescripteur a été refusée pour les raisons suivantes : ${statusJustification}.

Pour toute question concernant ce rejet, il est possible de nous contacter : contact@immersion-facile.beta.gouv.fr`,
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    AGENCY_CLOSED_FOR_INACTIVITY: {
      niceName: "Espace prescripteurs - Fermeture automatique",
      tags: [
        "template:espacePrescripteur_fermetureAutomatique",
        "theme:espacePrescripteur",
        "acteur:prescripteur",
        "role:admin",
      ],
      createEmailVariables: ({
        agencyName,
        numberOfMonthsWithoutConvention,
      }) => ({
        subject:
          "Fermeture automatique de votre organisme prescripteur sur Immersion Facilitée",
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `Votre structure "<strong>${agencyName}</strong>" a été automatiquement fermée sur Immersion Facilitée, car <strong>aucune convention n'a été validée (ou n'est en cours de validation) depuis plus de ${numberOfMonthsWithoutConvention} mois</strong>.

        Cette fermeture n’a pas d’impact sur les conventions qui auraient déjà été signées et archivées.

        Si votre organisme <strong>accueille des personnes en immersion</strong>, rien ne change :`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "si vous proposez des offres d’immersion vous pouvez continuer à recevoir des candidatures ;",
              "vous pouvez continuer à signer les conventions en tant qu’entreprise accueillante.",
            ],
          },
          {
            kind: "paragraph",
            content: "Notre équipe est à votre disposition si :",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "vous souhaitez reprendre votre activité de prescripteur en utilisant les conventions dématérialisées ;",
              "cette fermeture ne correspond pas à votre situation ;",
              "vous rencontrez des difficultés pour mobiliser le dispositif ou utiliser Immersion Facilitée ;",
              "vous avez besoin de mettre à jour les coordonnées de votre structure.",
            ],
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Contactez-nous",
            url: immersionFacileHelpdeskRootUrl,
            marginBottom: "lg",
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    AGENCY_INACTIVITY_WARNING: {
      niceName: "Espace prescripteurs - Prévention fermeture automatique",
      tags: [
        "template:espacePrescripteur_preventionFermetureAutomatique",
        "theme:espacePrescripteur",
        "acteur:prescripteur",
        "role:admin",
        "role:preValideur",
        "role:valideur",
        "role:lecteur",
      ],
      createEmailVariables: ({ agencyName }) => ({
        subject: `Votre organisme ${agencyName} risque d’être fermé pour inactivité`,
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `Nous constatons qu’<strong>aucune convention d’immersion n’a été validée (ou n'est en cours de validation) depuis 3 mois pour votre structure ${agencyName}</strong>.
        
        Vous rencontrez peut-être une difficulté pour :`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "utiliser la convention dématérialisée ;",
              "comprendre le dispositif de l’immersion professionnelle ;",
              "mobiliser Immersion Facilitée dans l’accompagnement de vos bénéficiaires.",
            ],
          },
          {
            kind: "paragraph",
            content: `Ou peut-être n’avez pas l’occasion de prescrire régulièrement des immersions.

        Quelle que soit votre situation, <strong>notre équipe peut vous accompagner</strong>, répondre à vos questions ou vérifier avec vous si votre référencement est toujours adapté.
        `,
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Contactez-nous",
            url: immersionFacileHelpdeskRootUrl,
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: `
        <strong>À savoir :</strong> Sans nouvelle convention initiée au cours des 3 prochains mois, votre structure sera automatiquement fermée pour inactivité. Elle pourra être réactivée sur simple demande.

        Des <a href="https://pages.immersion-facile.beta.gouv.fr/ressources-webinaires-prescripteurs-immersion-professionnelle-pmsmp/" target="_blank">ressources et webinaires</a> sont à votre disposition pour vous aider.

        `,
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    AGENCY_WITH_REFERS_TO_ACTIVATED: {
      niceName:
        "Agence - notification de l'agence prescriptrice lors de l'activation d'une agence accompagnatrice",
      tags: [
        "template:notification agence prescriptrice activation agence accompagnatrice",
        "theme:espacePrescripteur",
        "acteur:prescripteur",
        "role:valideur",
      ],
      createEmailVariables: ({
        nameOfAgencyRefering,
        refersToAgencyName,
        agencyLogoUrl,
        ...rest
      }) => ({
        subject:
          "Une structure d'accompagnement qui vous a désigné comme structure prescriptrice a été activée",
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `La structure d'accompagnement ${nameOfAgencyRefering} est activée sur Immersion facilitée.
        Elle a désigné comme prescripteur votre propre structure « ${refersToAgencyName} ».
        
        Cela signifie que vous allez recevoir des demandes de conventions initiées par des candidats ou entreprises qui sont accompagnés par la structure d'accompagnement ${nameOfAgencyRefering}.
        Ces demandes seront toutes examinées en premier lieu par la structure d'accompagnement. Si celle-ci confirme leur pertinence, vous les recevrez pour validation définitive (validées par ${rest.validatorEmails.join(
          ", ",
        )}).
        
        L'accompagnement lors du déroulement de l'immersion et du bilan relève de la responsabilité de la structure d'accompagnement.
        
        Merci à vous !`,
          },
        ],
        signature: defaultSignature("immersion"),
        agencyLogoUrl,
      }),
    },
    ASSESSMENT_BENEFICIARY_NOTIFICATION: {
      niceName: "Bilan - Bénéficiaire - Accompagnement au remplissage",
      tags: [
        "template:bilan_bénéficiaire_accompagnementBilan",
        "theme:bilan",
        "acteur:candidat",
        "role:beneficiaire",
      ],
      createEmailVariables: ({
        conventionId,
        beneficiaryFirstName,
        beneficiaryLastName,
        businessName,
        internshipKind,
        establishmentTutorEmail,
      }) => ({
        subject: `Remplissez le bilan de fin ${
          internshipKind === "immersion" ? "d'immersion" : "de mini-stage"
        } avec votre tuteur`,
        greetings: greetingsWithConventionId(
          conventionId,
          getFormattedFirstnameAndLastname({
            firstname: beneficiaryFirstName,
            lastname: beneficiaryLastName,
          }),
        ),
        blocks: [
          {
            kind: "paragraph",
            content: `
        Votre ${
          internshipKind === "immersion"
            ? "immersion professionnelle"
            : "mini-stage"
        } au sein de l'entreprise ${businessName} se termine.

        <strong>Préparez votre bilan avec votre tuteur</strong>

        Prenez quelques instants avec votre tuteur : il a reçu par mail l'accès au formulaire de bilan qu'il devra compléter en votre présence.

        Ce mail lui a été envoyé à l'adresse mentionnée sur la convention : ${establishmentTutorEmail}

        N'hésitez pas à lui demander s'il l'a bien reçu !

        <strong>Votre signature est nécessaire</strong>

        Une fois que votre tuteur aura complété le formulaire, vous recevrez un second mail vous invitant à :`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "Consulter et signer votre bilan en ligne",
              "Ajouter votre propre commentaire si vous souhaitez apporter des précisions sur votre expérience",
            ],
          },
          {
            kind: "paragraph",
            content: `<strong>Et après ?</strong>

        Une fois signé, le bilan final vous sera envoyé par mail ainsi qu'à votre conseiller.
        Ce document est précieux pour la suite de votre parcours professionnel, que ce soit pour une formation, une embauche ou une découverte de métier.
        `,
          },
        ],
        signature: defaultSignature(internshipKind),
      }),
    },
    ASSESSMENT_NEEDS_SIGNATURE_BENEFICIARY_NOTIFICATION: {
      niceName: "Bilan - Candidat - Signature du bilan",
      tags: [
        "template:bilan_candidat_signatureBilan",
        "theme:bilan",
        "acteur:candidat",
        "role:beneficiaire",
      ],
      createEmailVariables: ({
        beneficiaryFirstName,
        beneficiaryLastName,
        businessName,
        internshipKind,
        assessmentSignatureLink,
        conventionId,
        createdBy,
        recipientEmail,
        recipientPhoneNumber,
      }) => {
        const internshipKindLabel =
          internshipKind === "immersion"
            ? "immersion professionnelle"
            : "mini-stage";
        const createdByFullName = createdBy
          ? getFormattedFirstnameAndLastname({
              firstname: createdBy.firstName,
              lastname: createdBy.lastName,
            })
          : "";
        return {
          subject: `Votre bilan d'immersion est prêt à être signé`,
          greetings: greetingsWithConventionId(
            conventionId,
            getFormattedFirstnameAndLastname({
              firstname: beneficiaryFirstName,
              lastname: beneficiaryLastName,
            }),
          ),

          blocks: [
            {
              kind: "paragraph",
              content: `<strong>Nous espérons que votre ${internshipKindLabel} au sein de ${businessName} s’est bien déroulée et que cette expérience vous a été bénéfique.</strong>`,
            },
            {
              kind: "paragraph",
              content: createdBy
                ? `Le bilan de votre ${internshipKindLabel} a été complété par ${
                    createdByFullName
                      ? `${createdByFullName} (${createdBy.email})`
                      : createdBy.email
                  }, de ${createdBy.organizationName}. Vous pouvez dès maintenant le consulter et le signer en ligne.`
                : `Votre tuteur a rempli le bilan de votre ${internshipKindLabel}. Vous pouvez dès maintenant le consulter et le signer en ligne.`,
              marginBottom: "lg",
            },
            {
              kind: "paragraph",
              content:
                "<strong>Lors de la signature, vous aurez trois possibilités :</strong>",
              marginBottom: "sm",
            },
            {
              kind: "list",
              items: [
                "J’ai bien lu, je suis d’accord, rien à ajouter",
                "J’ai bien lu, je suis d’accord, je veux commenter",
                "J’ai bien lu, je ne suis pas d’accord, je veux commenter",
              ],
            },
            {
              kind: "paragraph",
              content:
                "Si vous décidez d’ajouter un commentaire, il sera intégré directement dans le bilan final.",
              marginBottom: "lg",
            },
            {
              kind: "button",
              label: "Consulter et signer le bilan",
              url: assessmentSignatureLink,
              marginBottom: "lg",
            },
            ...otpAccessBlocks({
              email: recipientEmail,
              phoneNumber: recipientPhoneNumber,
            }),
            {
              kind: "paragraph",
              content:
                "Une fois signé, le bilan sera automatiquement envoyé à vous, à l’entreprise et à votre accompagnateur au format PDF.",
            },
          ],
          signature: defaultSignature(internshipKind),
        };
      },
    },
    ASSESSMENT_CREATED_BENEFICIARY_NOTIFICATION: {
      niceName: "Bilan - Bénéficiaire - Bilan complété",
      tags: [
        "template:bilan_créé_bénéficiaire",
        "theme:bilan",
        "acteur:candidat",
        "role:beneficiaire",
      ],
      createEmailVariables: ({
        internshipKind,
        conventionId,
        beneficiaryFirstName,
        beneficiaryLastName,
        assessmentDocumentLink,
        recipientEmail,
        recipientPhoneNumber,
      }) => ({
        subject: `Immersion Facilitée - Le bilan de votre ${
          internshipKind === "immersion" ? "immersion" : "mini-stage"
        } est disponible !`,
        greetings: greetingsWithConventionId(
          conventionId,
          getFormattedFirstnameAndLastname({
            firstname: beneficiaryFirstName,
            lastname: beneficiaryLastName,
          }),
        ),
        blocks: [
          {
            kind: "paragraph",
            content: `Vous avez signé le bilan de votre période ${
              internshipKind === "immersion" ? "d'immersion" : "de mini-stage"
            }.
          La version finale, comprenant votre signature ainsi que les éventuels commentaires que vous avez ajoutés, est désormais disponible au format PDF.`,
          },
          {
            kind: "paragraph",
            content:
              "Ce bilan peut être un atout pour vos futures candidatures en mettant en valeur vos expériences et compétences acquises.",
          },
          {
            kind: "paragraph",
            content:
              "Nous vous invitons à télécharger dès maintenant en cliquant sur le bouton ci-dessous.",
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Consulter mon bilan",
            url: assessmentDocumentLink,
            marginBottom: "lg",
          },
          ...otpAccessBlocks({
            email: recipientEmail,
            phoneNumber: recipientPhoneNumber,
          }),
          {
            kind: "paragraph",
            content:
              "Nous vous encourageons à intégrer ce document dans vos candidatures afin de valoriser votre expérience auprès de vos futurs employeurs.",
          },
          {
            kind: "paragraph",
            content:
              "N'hésitez pas à revenir vers nous si vous avez des questions ou besoin d'aide supplémentaire.",
          },
        ],
        signature: defaultSignature(internshipKind),
      }),
    },
    ASSESSMENT_CREATED_ESTABLISHMENT_NOTIFICATION: {
      niceName: "Bilan - Établissement - Bilan complété",
      tags: [
        "template:bilan_etablissement_bilanComplete",
        "theme:bilan",
        "acteur:entreprise",
        "role:representantEntreprise",
        "role:tuteur",
      ],
      createEmailVariables: ({
        recipientFullName,
        beneficiaryFullName,
        linkToAssessment,
        businessName,
        internshipKind,
        recipientEmail,
        recipientPhoneNumber,
      }) => ({
        subject: `Le bilan ${
          internshipKind === "immersion" ? "de l'immersion" : "du mini stage"
        } de ${beneficiaryFullName} est complété`,
        greetings: `Bonjour ${recipientFullName},`,
        blocks: [
          {
            kind: "paragraph",
            content: `Le bilan ${
              internshipKind === "immersion"
                ? "de l’immersion"
                : "du mini stage"
            } de ${beneficiaryFullName} au sein de votre entreprise ${businessName} est désormais finalisé et signé par le candidat.`,
          },
          {
            kind: "paragraph",
            content:
              "Vous pouvez télécharger la version finale en PDF, incluant toutes les informations et éventuels commentaires du candidat, en cliquant sur le bouton ci-dessous.",
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Consulter le bilan",
            url: linkToAssessment,
            marginBottom: "lg",
          },
          ...otpAccessBlocks({
            email: recipientEmail,
            phoneNumber: recipientPhoneNumber,
          }),
          {
            kind: "paragraph",
            content: `Merci pour votre engagement dans l’accueil et l’accompagnement des personnes en ${
              internshipKind === "immersion" ? "immersion" : "mini stage"
            }. Votre contribution est précieuse pour la réussite de leur parcours.`,
          },
        ],
        signature: defaultSignature(internshipKind),
      }),
    },
    ASSESSMENT_CREATED_WITH_STATUS_COMPLETED_AGENCY_NOTIFICATION: {
      niceName:
        "Bilan - Prescripteurs - Notification de création du bilan à l'agence (cas complet ou partiel)",
      tags: [
        "template:bilan_complet_ou_partiel_créé_prescripteur_confirmation",
        "theme:bilan",
        "acteur:prescripteur",
        "role:preValideur",
        "role:valideur",
      ],
      createEmailVariables: ({
        agencyReferentName,
        beneficiaryFirstName,
        beneficiaryLastName,
        businessName,
        conventionId,
        conventionDateEnd,
        immersionObjective,
        internshipKind,
        immersionAppellationLabel,
        assessment,
        numberOfHoursMade,
        manageConventionLink,
      }) => {
        const lastDayOfPresence =
          assessment.status === "COMPLETED"
            ? conventionDateEnd
            : assessment.lastDayOfPresence;
        return {
          subject: `Pour information : évaluation ${
            internshipKind === "immersion" ? "de l'immersion" : "du mini-stage"
          } de ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })}`,
          greetings: greetingsWithConventionId(conventionId),
          blocks: [
            {
              kind: "paragraph",
              content: `Le bilan ${
                internshipKind === "immersion"
                  ? "de l'immersion"
                  : "du mini-stage"
              } de ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })} au sein de l'entreprise ${businessName} est désormais finalisé et signé par le candidat.`,
            },
            {
              kind: "paragraph",
              content: "<strong>📄 Informations principales</strong>",
              marginBottom: "sm",
            },
            {
              kind: "list",
              items: [
                `Métier observé : ${immersionAppellationLabel}`,
                `Objectif ${
                  internshipKind === "immersion"
                    ? "de l'immersion"
                    : "du mini-stage"
                } : ${immersionObjective}`,
                "Immersion réalisée : Oui",
                `Nombre d'heures totales de l'immersion : ${numberOfHoursMade}`,
                `Date réelle de fin de l'immersion : ${toDisplayedDate({
                  date: new Date(lastDayOfPresence),
                  withHours: false,
                })}`,
              ],
            },
            {
              kind: "paragraph",
              content: "<strong>📊 Résultats de l'immersion :</strong>",
              marginBottom: "sm",
            },
            {
              kind: "list",
              items: [
                `Embauche : ${assessment.endedWithAJob ? "Oui" : "Non"}`,
                ...(assessment.endedWithAJob
                  ? [
                      `Date d'embauche : ${toDisplayedDate({
                        date: new Date(assessment.contractStartDate),
                      })}`,
                      `Type de contrat : ${assessment.typeOfContract}`,
                    ]
                  : []),
              ],
            },
            {
              kind: "paragraph",
              content: "<strong>⭐ Evaluation de l'entreprise</strong>",
              marginBottom: "sm",
            },
            {
              kind: "list",
              items: [
                `Appréciation générale : ${assessment.establishmentFeedback}`,
                `Conseils pour la suite : ${assessment.establishmentAdvices}`,
              ],
            },
            {
              kind: "paragraph",
              content: "<strong>✍️ Validation du candidat</strong>",
              marginBottom: "sm",
            },
            {
              kind: "list",
              items: [
                `Choix exprimés : ${assessment.beneficiaryAgreement ? "J'ai bien lu, je suis d'accord" : "J'ai bien lu, je ne suis pas d'accord"}`,
                ...(assessment.beneficiaryFeedback
                  ? [`Commentaire : ${assessment.beneficiaryFeedback}`]
                  : []),
              ],
              marginBottom: "lg",
            },
            {
              kind: "button",
              label: "Consulter le bilan",
              url: manageConventionLink,
              marginBottom: "lg",
            },
            {
              kind: "paragraph",
              content: `
          Ce document a également été communiqué à l’entreprise et au candidat.
          ${
            agencyReferentName
              ? `
            <strong>Conseiller : </strong>${agencyReferentName}
            `
              : ""
          }

          `,
            },
          ],
          signature: defaultSignature(internshipKind),
        };
      },
    },
    ASSESSMENT_CREATED_WITH_STATUS_DID_NOT_SHOW_AGENCY_NOTIFICATION: {
      niceName:
        "Bilan - Prescripteurs - Notification de création du bilan à l'agence - (cas absent)",
      tags: [
        "template:bilan_absent_créé_prescripteur_confirmation",
        "theme:bilan",
        "acteur:prescripteur",
        "role:valideur",
        "role:preValideur",
      ],
      createEmailVariables: ({
        agencyReferentName,
        beneficiaryFirstName,
        beneficiaryLastName,
        businessName,
        conventionId,
        immersionObjective,
        internshipKind,
        immersionAppellationLabel,
      }) => ({
        subject: `Pour information : évaluation ${
          internshipKind === "immersion" ? "de l'immersion" : "du mini-stage"
        } de ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })}`,
        greetings: greetingsWithConventionId(conventionId),
        blocks: [
          {
            kind: "paragraph",
            content: `${
              internshipKind === "immersion" ? "L'immersion" : "Le mini-stage"
            } prévue pour ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })}, au sein de l'entreprise ${businessName} n'a pas eu lieu.`,
          },
          {
            kind: "list",
            items: [
              `<strong>Métier observé :</strong> ${immersionAppellationLabel}`,
              `<strong>Objectif ${
                internshipKind === "immersion"
                  ? "de l'immersion"
                  : "du mini-stage"
              } :</strong> ${immersionObjective}`,
            ],
          },
          {
            kind: "paragraph",
            content: `Nous vous invitons à contacter l'entreprise si vous souhaitez obtenir des précisions supplémentaires.
          
          ${
            agencyReferentName
              ? `
            <strong>Conseiller :</strong> ${agencyReferentName}
            `
              : ""
          }
          `,
          },
        ],
        signature: defaultSignature(internshipKind),
      }),
    },
    ASSESSMENT_ESTABLISHMENT_NOTIFICATION: {
      niceName: "Bilan - Entreprise - Lien de creation du bilan",
      tags: [
        "template:bilan_entreprise_formulaireBilan",
        "theme:bilan",
        "acteur:entreprise",
        "role:tuteur",
      ],
      createEmailVariables: ({
        agencyLogoUrl,
        beneficiaryFirstName,
        beneficiaryLastName,
        conventionId,
        establishmentTutorName,
        assessmentCreationLink,
        internshipKind,
        recipientEmail,
        recipientPhoneNumber,
      }) => {
        const beneficiaryName = getFormattedFirstnameAndLastname({
          firstname: beneficiaryFirstName,
          lastname: beneficiaryLastName,
        });
        const isImmersion = internshipKind === "immersion";
        return {
          subject: `Pour action : complétez le bilan ${
            isImmersion ? "de l'immersion" : "du mini stage"
          } de ${beneficiaryName}`,
          greetings: greetingsWithConventionId(
            conventionId,
            establishmentTutorName,
          ),
          blocks: [
            {
              kind: "paragraph",
              content: `${
                isImmersion ? "L'immersion professionnelle" : "Le mini stage"
              } de ${beneficiaryName} au sein de votre entreprise est en passe de s'achever.`,
            },
            {
              kind: "paragraph",
              content: "Nous vous remercions de votre accueil.",
            },
            {
              kind: "paragraph",
              content: `Pouvez-vous indiquer si ${
                isImmersion
                  ? "cette immersion s'est bien déroulée"
                  : "ce mini stage s'est bien déroulé"
              } jusqu'à sa date de fin prévue ?`,
              marginBottom: "lg",
            },
            {
              kind: "button",
              label: "Compléter le bilan",
              url: assessmentCreationLink,
              marginBottom: "lg",
            },
            ...otpAccessBlocks({
              email: recipientEmail,
              phoneNumber: recipientPhoneNumber,
            }),
            {
              kind: "paragraph",
              content:
                "Ces informations sont importantes pour la suite de son parcours professionnel.",
            },
            {
              kind: "paragraph",
              content:
                "En cas de difficulté, prévenez au plus vite la structure d'accompagnement pour que vous soyez conseillé au mieux.",
            },
            {
              kind: "paragraph",
              content: "Merci !",
            },
          ],
          signature: defaultSignature(internshipKind),

          agencyLogoUrl,
        };
      },
    },
    ASSESSMENT_ESTABLISHMENT_REMINDER: {
      niceName: "Bilan - Entreprise - Relance",
      tags: [
        "template:bilan_entreprise_relance",
        "theme:bilan",
        "acteur:entreprise",
        "role:tuteur",
      ],
      createEmailVariables: ({
        assessmentCreationLink,
        beneficiaryFirstName,
        beneficiaryLastName,
        establishmentTutorFirstName,
        establishmentTutorLastName,
        conventionId,
        internshipKind,
        recipientEmail,
        recipientPhoneNumber,
      }) => ({
        subject: `Immersion Facilitée - Bilan non complété pour l'immersion de ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName })}`,
        greetings: greetingsWithConventionId(
          conventionId,
          getFormattedFirstnameAndLastname({
            firstname: establishmentTutorFirstName,
            lastname: establishmentTutorLastName,
          }),
        ),
        blocks: [
          {
            kind: "paragraph",
            content: `L'immersion de ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })} au sein de votre établissement s'est terminée il y a quelques jours.`,
          },
          {
            kind: "paragraph",
            content:
              "Pour finaliser cette démarche, il vous reste à compléter le bilan de fin d'immersion.",
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: "<strong>Ce bilan est essentiel :</strong>",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "Il permet au candidat d'avoir un retour sur son expérience,",
              "Il aide les prescripteurs à mieux l'accompagner dans la suite de son parcours,",
              "Il contribue à améliorer le fonctionnement de notre service.",
            ],
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Compléter le bilan",
            url: assessmentCreationLink,
            marginBottom: "lg",
          },
          ...otpAccessBlocks({
            email: recipientEmail,
            phoneNumber: recipientPhoneNumber,
          }),
          {
            kind: "paragraph",
            content:
              "En cas de difficulté, prévenez au plus vite la structure d'accompagnement pour que vous soyez conseillé au mieux.",
          },
          {
            kind: "paragraph",
            content: "Merci !",
          },
        ],
        signature: defaultSignature(internshipKind),
      }),
    },
    ASSESSMENT_DELETED_ESTABLISHMENT_NOTIFICATION: {
      niceName: "Bilan - Entreprise - Bilan supprimé",
      tags: [
        "template:bilanSupprimé",
        "theme:bilan",
        "acteur:entreprise",
        "role:tuteur",
      ],
      createEmailVariables: ({
        assessmentCreationLink,
        beneficiaryName,
        establishmentTutorName,
        justification,
        internshipKind,
        recipientEmail,
        recipientPhoneNumber,
      }) => ({
        subject: `Le bilan d’immersion de ${beneficiaryName} a été supprimé.`,
        greetings: `Bonjour ${establishmentTutorName},`,
        blocks: [
          {
            kind: "paragraph",
            content: `
        Le bilan ${
          internshipKind === "immersion" ? "de l’immersion" : "du mini-stage"
        } de ${beneficiaryName} a été supprimé par l’équipe Immersion Facilitée.

        <strong>Motif indiqué :</strong>
        ${justification}

        Un nouveau bilan peut désormais être complété :
        `,
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Compléter à nouveau le bilan",
            url: assessmentCreationLink,
            marginBottom: "lg",
          },
          ...otpAccessBlocks({
            email: recipientEmail,
            phoneNumber: recipientPhoneNumber,
          }),
          {
            kind: "paragraph",
            content: `Si besoin, l’équipe Immersion Facilitée reste disponible pour vous accompagner dans cette nouvelle saisie.

        `,
          },
        ],
        signature: defaultSignature(internshipKind),
      }),
    },
    ASSESSMENT_DELETED_BENEFICIARY_NOTIFICATION: {
      niceName: "Bilan - Bénéficiaire - Bilan supprimé",
      tags: [
        "template:bilanSupprimé",
        "theme:bilan",
        "acteur:candidat",
        "role:beneficiaire",
      ],
      createEmailVariables: ({
        beneficiaryName,
        conventionId,
        internshipKind,
      }) => ({
        subject:
          "Immersion Facilitée - Le bilan de votre immersion va être mis à jour",
        greetings: `Bonjour ${beneficiaryName},`,
        blocks: [
          {
            kind: "paragraph",
            content: `
        Suite à une demande adressée à notre support, le bilan de votre ${internshipKind === "immersion" ? "immersion liée" : "mini-stage lié"}  à la convention ${conventionId} a été supprimé par l’équipe Immersion Facilitée.
        
        Cette suppression permet de corriger ou mettre à jour les informations du bilan. Un nouveau bilan vous sera transmis prochainement.
        `,
          },
          {
            kind: "highlight",
            content: `
          Si vous avez déjà téléchargé votre bilan en PDF, nous vous invitons à ne pas en tenir compte, celui-ci n’étant plus valide.
          `,
          },
          {
            kind: "paragraph",
            content: `Vous serez informé(e) dès que le nouveau bilan sera disponible.
        
        Si besoin, notre équipe reste bien entendu à votre disposition pour vous accompagner.

        `,
          },
        ],
        signature: defaultSignature(internshipKind),
      }),
    },
    CANCELLED_CONVENTION_NOTIFICATION: {
      niceName: "Convention - Annulée",
      tags: [
        "template:annulation demande d'immersion",
        "theme:convention",
        "acteur:candidat",
        "acteur:entreprise",
        "acteur:prescripteur",
        "role:beneficiaire",
        "role:employeurActuel",
        "role:preValideur",
        "role:valideur",
        "role:representantEntreprise",
        "role:representantLégal",
        "role:tuteur",
      ],
      createEmailVariables: ({
        agencyLogoUrl,
        agencyName,
        beneficiaryFirstName,
        beneficiaryLastName,
        businessName,
        conventionId,
        immersionProfession,
        internshipKind,
        signature,
        dateEnd,
        dateStart,
        justification,
      }) => ({
        subject:
          internshipKind === "immersion"
            ? `Annulation de la demande d'immersion pour observer l'activité de ${immersionProfession} au sein de ${businessName}`
            : `Mini Stage - Annulation de la demande de mini stage pour l'activité de ${immersionProfession} au sein de ${businessName}`,
        greetings: greetingsWithConventionId(conventionId),
        blocks: [
          {
            kind: "paragraph",
            content: `
      Nous vous informons que la demande ${
        internshipKind === "immersion"
          ? "d'immersion professionnelle"
          : "de mini stage"
      } de ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })} dans l'entreprise ${businessName}, qui devait se dérouler du ${displayDate(dateStart)} au ${displayDate(dateEnd)} a été annulée par ${agencyName}.
      
      La demande a été annulée pour la raison suivante :
      
      ${justification}
      
      Vous pouvez vous rapprocher de votre conseiller${
        internshipKind === "immersion"
          ? ""
          : " de la Chambre consulaire ayant émis la convention"
      } pour en échanger ou établir une nouvelle demande si nécessaire.      
      `,
          },
        ],
        signature: `Bien cordialement,
      ${signature}`,
        agencyLogoUrl,
      }),
    },
    CONTACT_BY_EMAIL_CANDIDATE_CONFIRMATION: {
      niceName: "Candidat - Confirmation de la demande de contact",
      tags: [
        "template:confirmation_contact_email_candidat",
        "acteur:candidat",
        "theme:MER",
        "role:beneficiaire",
      ],
      createEmailVariables: ({
        kind,
        beneficiaryFirstName,
        beneficiaryLastName,
        businessName,
        beneficiaryDashboardUrl,
      }) => ({
        subject: ` Immersion Facilitée - Confirmation de l’envoi de votre candidature auprès de ${businessName}`,
        greetings: `Bonjour ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })},`,
        blocks: [
          {
            kind: "paragraph",
            content: `<strong>Nous vous confirmons que votre candidature pour ${kind === "IF" ? "une immersion professionnelle" : "un stage"} a bien été transmise à ${businessName}</strong>. L'entreprise doit maintenant examiner votre demande.

        Si elle l'accepte, elle vous contactera pour discuter des détails de votre ${kind === "IF" ? "immersion" : "stage"}.
        De votre côté, vous avez la possibilité d'échanger avec elle directement depuis votre espace personnel. C'est l'endroit idéal pour appuyer votre candidature, montrer votre motivation ou répondre à ses éventuelles questions.
        `,
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Accéder à mon espace",
            url: beneficiaryDashboardUrl,
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: "<strong>Comment maximiser vos chances ?</strong>",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "Si l'entreprise ne répond pas sous <strong>15 jours</strong>, appelez-la directement.",
              "Postulez à au moins <strong>3 entreprises</strong> pour multiplier vos opportunités.",
            ],
          },
          {
            kind: "paragraph",
            content: `Les entreprises ne répondent pas toujours, mais cela ne remet pas en cause votre valeur. Gardez confiance !
          
          Si vous avez besoin d'aide pour préparer votre relance, n'hésitez pas à contacter votre conseiller.
          
          Bonne chance pour la suite de vos démarches ! Nous restons à votre disposition.
          `,
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    CONTACT_BY_EMAIL_REQUEST_MINISTAGE: {
      niceName: "MER - Entreprises - Demande de mini-stage",
      tags: [
        "template:demandeStage",
        "theme:MER",
        "acteur:entreprise",
        "role:admin",
        "role:contact",
      ],
      createEmailVariables: ({
        appellationLabel,
        businessAddress,
        businessName,
        contactFirstName,
        contactLastName,
        discussionUrl,
        levelOfEducation,
        potentialBeneficiaryDatePreferences,
        potentialBeneficiaryFirstName,
        potentialBeneficiaryLastName,
        potentialBeneficiaryPhone,
      }) => {
        const details = [
          `<strong>Métier :</strong> ${appellationLabel}`,
          potentialBeneficiaryDatePreferences &&
            `<strong>Période :</strong> ${potentialBeneficiaryDatePreferences}`,
        ].filter(filterNotFalsy);

        const profile = [
          levelOfEducation &&
            `<strong>Classe :</strong> ${labelsForContactLevelOfEducation[levelOfEducation]}`,
        ].filter(filterNotFalsy);

        return {
          subject: `${getFormattedFirstnameAndLastname({ firstname: potentialBeneficiaryFirstName, lastname: potentialBeneficiaryLastName })} vous contacte pour une demande de stage sur le métier de ${appellationLabel}`,
          greetings: contactRequestGreetings({
            contactFirstName,
            contactLastName,
          }),
          blocks: [
            {
              kind: "paragraph",
              content: `Vous avez reçu une nouvelle demande de stage via Immersion Facilitée pour votre entreprise <strong>${businessName}</strong> (${businessAddress}) :

<strong>${getFormattedFirstnameAndLastname({ firstname: potentialBeneficiaryFirstName, lastname: potentialBeneficiaryLastName })}</strong>`,
              marginBottom: "sm",
            },
            {
              kind: "list",
              items: details,
              marginBottom: profile.length > 0 ? "md" : "lg",
            },
            ...(profile.length > 0
              ? [
                  {
                    kind: "paragraph",
                    content: "<strong>En savoir plus sur son profil :</strong>",
                    marginBottom: "sm",
                  } satisfies EmailBlock,
                  {
                    kind: "list",
                    items: profile,
                    marginBottom: "lg",
                  } satisfies EmailBlock,
                ]
              : []),
            {
              kind: "button",
              label: `Répondre à ${getFormattedFirstnameAndLastname({ firstname: potentialBeneficiaryFirstName })} via mon espace`,
              url: discussionUrl,
              marginBottom: "lg",
            },
            {
              kind: "paragraph",
              content: `Cette personne attend votre réponse. Vous pouvez lui répondre directement depuis cet email (ou utiliser le bouton ci-dessus) : votre message lui sera transmis.

          ${transferReplyWarning}

          En cas d'absence de réponse par email, vous pouvez aussi appeler ${getFormattedFirstnameAndLastname({ firstname: potentialBeneficiaryFirstName })} directement par téléphone : ${potentialBeneficiaryPhone}.`,
            },
          ],
          signature: `À bientôt,
          L'équipe Immersion Facilitée`,
        };
      },
    },
    CONTACT_BY_EMAIL_REQUEST_IMMERSION: {
      niceName: "MER - Entreprises - Demande d'immersion",
      tags: [
        "template:demandeImmersion",
        "theme:MER",
        "acteur:entreprise",
        "role:admin",
        "role:contact",
      ],
      createEmailVariables: ({
        appellationLabel,
        businessAddress,
        businessName,
        contactFirstName,
        contactLastName,
        discussionUrl,
        immersionObjective,
        potentialBeneficiaryDatePreferences,
        potentialBeneficiaryDurationPreferences,
        potentialBeneficiaryExperienceAdditionalInformation,
        potentialBeneficiaryFirstName,
        potentialBeneficiaryLastName,
        potentialBeneficiaryMotivation,
        potentialBeneficiaryPhone,
        potentialBeneficiaryResumeLink,
      }) => {
        const details = [
          `<strong>Métier :</strong> ${appellationLabel}`,
          immersionObjective &&
            `<strong>Objectif :</strong> ${labelsForImmersionObjective[immersionObjective]}`,
          potentialBeneficiaryDatePreferences &&
            `<strong>Période :</strong> ${potentialBeneficiaryDatePreferences}`,
          potentialBeneficiaryDurationPreferences &&
            `<strong>Durée :</strong> ${potentialBeneficiaryDurationPreferences}`,
        ].filter(filterNotFalsy);

        const profile = [
          potentialBeneficiaryMotivation &&
            `<strong>Pourquoi cette immersion :</strong> ${potentialBeneficiaryMotivation}`,
          potentialBeneficiaryExperienceAdditionalInformation &&
            `<strong>Compétences, expériences et savoirs-être :</strong> ${potentialBeneficiaryExperienceAdditionalInformation}`,
          potentialBeneficiaryResumeLink &&
            `<strong>CV ou profil en ligne :</strong> ${potentialBeneficiaryResumeLink}`,
        ].filter(filterNotFalsy);

        return {
          subject: `${getFormattedFirstnameAndLastname({ firstname: potentialBeneficiaryFirstName, lastname: potentialBeneficiaryLastName })} vous contacte pour une demande d'immersion sur le métier de ${appellationLabel}`,
          greetings: contactRequestGreetings({
            contactFirstName,
            contactLastName,
          }),
          blocks: [
            {
              kind: "paragraph",
              content: `Vous avez reçu une nouvelle demande d'immersion via Immersion Facilitée pour votre entreprise <strong>${businessName}</strong> (${businessAddress}) :

<strong>${getFormattedFirstnameAndLastname({ firstname: potentialBeneficiaryFirstName, lastname: potentialBeneficiaryLastName })}</strong>`,
              marginBottom: "sm",
            },
            {
              kind: "list",
              items: details,
              marginBottom: profile.length > 0 ? "md" : "lg",
            },
            ...(profile.length > 0
              ? [
                  {
                    kind: "paragraph",
                    content: "<strong>En savoir plus sur son profil :</strong>",
                    marginBottom: "sm",
                  } satisfies EmailBlock,
                  {
                    kind: "list",
                    items: profile,
                    marginBottom: "lg",
                  } satisfies EmailBlock,
                ]
              : []),
            {
              kind: "button",
              label: `Répondre à ${getFormattedFirstnameAndLastname({ firstname: potentialBeneficiaryFirstName })} via mon espace`,
              url: discussionUrl,
              marginBottom: "lg",
            },
            {
              kind: "paragraph",
              content: `Cette personne attend votre réponse. Vous pouvez lui répondre directement depuis cet email (ou utiliser le bouton ci-dessus) : votre message lui sera transmis.

          ${transferReplyWarning}

          En cas d'absence de réponse par email, vous pouvez aussi appeler ${getFormattedFirstnameAndLastname({ firstname: potentialBeneficiaryFirstName })} directement par téléphone : ${potentialBeneficiaryPhone}.`,
            },
          ],
          signature: `À bientôt,
          L'équipe Immersion Facilitée`,
        };
      },
    },
    CONTACT_BY_PHONE_INSTRUCTIONS: {
      niceName: "Établissement - MER - instructions par téléphone",
      tags: [
        "template:mise en relation tel",
        "theme:MER",
        "acteur:candidat",
        "role:beneficiaire",
      ],
      createEmailVariables: ({
        businessName,
        contactFirstName,
        contactLastName,
        contactPhone,
        kind,
        potentialBeneficiaryFirstName,
        potentialBeneficiaryLastName,
      }) => ({
        subject: `Coordonnées téléphoniques pour faire votre demande ${kind === "IF" ? "d'immersion" : "de stage"}`,
        greetings: `Bonjour ${getFormattedFirstnameAndLastname({ firstname: potentialBeneficiaryFirstName, lastname: potentialBeneficiaryLastName })},`,
        blocks: [
          {
            kind: "paragraph",
            content: `
      Vous avez manifesté de l’intérêt pour réaliser ${kind === "IF" ? "une immersion professionnelle" : "un stage"} au sein de l’entreprise ${businessName}.
      Cette entreprise a souhaité être contactée par téléphone.

      Voici ses coordonnées :`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              ...(contactFirstName && contactLastName
                ? [
                    `Personne à contacter : ${getFormattedFirstnameAndLastname({ firstname: contactFirstName, lastname: contactLastName })}`,
                  ]
                : []),
              `Numéro de téléphone : ${contactPhone}`,
            ],
          },
          {
            kind: "paragraph",
            content: `Ces informations sont personnelles et confidentielles. Elles ne peuvent pas être communiquées à d’autres personnes.
      Merci !`,
          },
          ...(kind === "IF" ? advices : []),
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    CONTACT_IN_PERSON_INSTRUCTIONS: {
      niceName: "Établissement - MER - instructions en personne",
      tags: [
        "template:mise en relation en personne",
        "theme:MER",
        "acteur:candidat",
        "role:beneficiaire",
      ],
      createEmailVariables: ({
        welcomeAddress,
        businessName,
        contactFirstName,
        contactLastName,
        kind,
        potentialBeneficiaryFirstName,
        potentialBeneficiaryLastName,
      }) => ({
        subject: `Coordonnées de l'entreprise pour faire votre demande ${kind === "IF" ? "d'immersion" : "de stage"}`,
        greetings: `Bonjour ${getFormattedFirstnameAndLastname({ firstname: potentialBeneficiaryFirstName, lastname: potentialBeneficiaryLastName })},`,
        blocks: [
          {
            kind: "paragraph",
            content: `Vous avez manifesté de l’intérêt pour réaliser ${kind === "IF" ? "une immersion professionnelle" : "un stage"} au sein de l’entreprise ${businessName}.

    Cette entreprise souhaite que vous vous rendiez sur place pour présenter votre demande. 

    Voici les coordonnées :`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              ...(contactFirstName && contactLastName
                ? [
                    `Personne à contacter : <strong>${getFormattedFirstnameAndLastname({ firstname: contactFirstName, lastname: contactLastName })}</strong>`,
                  ]
                : []),
              `Adresse de l'entreprise : <strong>${welcomeAddress}</strong>`,
            ],
          },
          {
            kind: "highlight",
            content:
              "Ces informations sont personnelles et confidentielles. Elles ne peuvent pas être communiquées à d’autres personnes. ",
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    CONVENTION_SUMMARY_NOTIFICATION_TO_AGENCY: {
      niceName: "Convention - Récapitulatif quotidien agence",
      tags: [
        "template:récapitulatif quotidien agence",
        "theme:convention",
        "acteur:prescripteur",
        "role:preValideur",
        "role:valideur",
      ],
      createEmailVariables: ({
        conventionsToManage,
        conventionsToReview,
        newConventions,
        validatedConventions,
        validatedConventionsPeriodLabel,
        agencyName,
        domain,
      }) => ({
        subject: "Vos conventions d'immersion à traiter aujourd'hui",
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `Voici le récapitulatif quotidien des conventions d'immersion à traiter par votre agence : <strong>${agencyName}</strong>.`,
          },
          {
            kind: "callout",
            blocks: [
              {
                kind: "paragraph",
                content: `<strong>${conventionsToManage} action(s) urgente(s)</strong>
          Ces conventions ont déjà commencé ou démarrent dans les 5 jours et nécessitent une action de votre part.`,
              },
              {
                kind: "buttonsGroup",
                buttons: [
                  {
                    label: "Accéder au tableau de bord",
                    url: makeRouteAbsoluteUrl({
                      route: frontRoutes.agencyDashboard({}),
                      baseUrl: `https://${domain}`,
                    }),
                  },
                ],
              },
            ],
          },
          {
            kind: "paragraph",
            content: [
              conventionsToReview > 0 &&
                `<strong>🖊️ ${conventionsToReview} convention(s) à examiner</strong>
        Ces conventions sont en attente de pré-validation ou de validation.`,
              newConventions > 0 &&
                `<strong>🆕 ${newConventions} nouvelle(s) convention(s)</strong>
        Vous pouvez dès maintenant vérifier les informations renseignées et suivre leur signature.`,
              validatedConventions > 0 &&
                `<strong>🚀 ${validatedConventions} nouvelle(s) immersions sont désormais confirmées</strong>
        Ces conventions ont été validées par votre agence ${validatedConventionsPeriodLabel}.`,
            ]
              .filter(Boolean)
              .join("\n\n"),
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    CONVENTION_TRANSFERRED_AGENCY_NOTIFICATION: {
      niceName: "Convention - Changement prescripteur pour agence",
      tags: [
        "template:changement prescripteur demande d'immersion pour prescripteur",
        "theme:convention",
        "acteur:prescripteur",
        "role:preValideur",
        "role:valideur",
      ],
      createEmailVariables: ({
        previousAgencyName,
        justification,
        manageConventionLink,
        conventionId,
        beneficiaryFirstName,
        beneficiaryLastName,
        beneficiaryEmail,
        beneficiaryPhone,
        internshipKind,
      }) => ({
        subject: `${previousAgencyName} vous a transmis une demande d'immersion`,
        greetings: greetingsWithConventionId(conventionId),
        blocks: [
          {
            kind: "paragraph",
            content: `${previousAgencyName} a redirigé une demande d'immersion professionnelle vers votre structure pour la raison suivante :

${justification}

Vous pouvez vous rapprocher du candidat ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })} :`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [`Email : ${beneficiaryEmail}`, `Tél : ${beneficiaryPhone}`],
            marginBottom: "lg",
          },
          {
            kind: "button",
            url: manageConventionLink,
            label: "Examiner la demande",
            marginBottom: "lg",
          },
        ],
        signature: defaultSignature(internshipKind),
      }),
    },
    CONVENTION_TRANSFERRED_SIGNATORY_NOTIFICATION: {
      niceName: "Convention - Changement prescripteur pour signataire",
      tags: [
        "template:changement prescripteur demande d'immersion pour signataire",
        "acteur:candidat",
        "acteur:entreprise",
        "theme:convention",
        "role:beneficiaire",
        "role:representantLégal",
        "role:employeurActuel",
        "role:representantEntreprise",
        "role:tuteur",
      ],
      createEmailVariables: ({
        internshipKind,
        immersionProfession,
        previousAgencyName,
        newAgencyName,
        agencyAddress,
        businessName,
        justification,
        manageConventionLink,
        conventionId,
      }) => ({
        subject: `Changement de prescripteur de la demande d'immersion pour observer l'activité de ${immersionProfession} au sein de ${businessName}`,
        greetings: greetingsWithConventionId(conventionId),
        blocks: [
          {
            kind: "paragraph",
            content: `Nous vous informons que le prescripteur ${previousAgencyName} a redirigé votre demande d'immersion professionnelle vers un autre prescripteur pour la raison suivante :

        ${justification}
        
        Vous pouvez vous rapprocher de votre conseiller chez ${newAgencyName} - ${agencyAddress} pour suivre votre demande.`,
            marginBottom: "lg",
          },
          {
            kind: "button",
            url: manageConventionLink,
            label: "Voir l'état de ma demande",
            marginBottom: "lg",
          },
        ],
        signature: defaultSignature(internshipKind),
      }),
    },
    DEMO_EMAIL_COMPONENTS: {
      niceName: "[DEMO] Composants email",
      tags: ["template:demo_email_components"],
      createEmailVariables: ({ agencyLogoUrl, demoUrl, internshipKind }) => ({
        subject: `[DEMO] Composants email (${internshipKind})`,
        agencyLogoUrl,
        greetings: `<strong>[FIXE] greetings</strong>
          Toujours juste sous le header, jamais déplaçable.`,
        blocks: [
          {
            kind: "paragraph",
            content: "<strong>paragraph</strong>",
          },
          {
            kind: "paragraph",
            content: `Du texte écrit en HTML, qui accepte du <strong>gras</strong>, de l'<em>italique</em> ou un <a href="${demoUrl}">lien</a>.`,
          },
          {
            kind: "paragraph",
            content: "<strong>list</strong>",
          },
          {
            kind: "list",
            items: [
              "à puces (par défaut)",
              "deuxième élément, avec du <strong>gras</strong>",
              `troisième élément, avec un <a href="${demoUrl}">lien</a>`,
            ],
          },
          {
            kind: "list",
            numbered: true,
            items: ["numbered", "deuxième élément", "troisième élément"],
          },
          {
            kind: "paragraph",
            content: "<strong>button</strong>",
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "primary (par défaut)",
            url: demoUrl,
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "secondary",
            url: demoUrl,
            priority: "secondary",
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "tertiary",
            url: demoUrl,
            priority: "tertiary",
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: "<strong>buttonsGroup</strong>",
            marginBottom: "lg",
          },
          {
            kind: "buttonsGroup",
            buttons: [
              { label: "vertical (par défaut)", url: demoUrl },
              { label: "secondary", url: demoUrl, priority: "secondary" },
              { label: "tertiary", url: demoUrl, priority: "tertiary" },
            ],
            marginBottom: "lg",
          },
          {
            kind: "buttonsGroup",
            layout: "horizontal",
            buttons: [
              { label: "horizontal", url: demoUrl },
              { label: "secondary", url: demoUrl, priority: "secondary" },
              { label: "tertiary", url: demoUrl, priority: "tertiary" },
            ],
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: "<strong>highlight</strong>",
          },
          {
            kind: "highlight",
            content: `Du texte écrit en HTML, qui accepte du <strong>gras</strong>, de l'<em>italique</em> ou un <a href="${demoUrl}">lien</a>.`,
          },
          {
            kind: "paragraph",
            content: "<strong>callout</strong>",
          },
          {
            kind: "callout",
            blocks: [
              {
                kind: "paragraph",
                content: `<strong>primary (par défaut), sans buttonsGroup :</strong> du texte écrit en HTML, qui accepte du <strong>gras</strong>, de l'<em>italique</em> ou un <a href="${demoUrl}">lien</a>.`,
              },
              {
                kind: "paragraph",
                content: "<strong>Une liste à puces :</strong>",
              },
              { kind: "list", items: ["item 1", "item 2", "..."] },
              {
                kind: "paragraph",
                content: "<strong>Une liste numérotée :</strong>",
              },
              {
                kind: "list",
                numbered: true,
                items: ["item 1", "item 2", "..."],
              },
            ],
          },
          {
            kind: "callout",
            variant: "secondary",
            blocks: [
              {
                kind: "paragraph",
                content: `<strong>secondary, sans buttonsGroup :</strong> du texte écrit en HTML, qui accepte du <strong>gras</strong>, de l'<em>italique</em> ou un <a href="${demoUrl}">lien</a>.`,
              },
              {
                kind: "paragraph",
                content: "<strong>Une liste à puces :</strong>",
              },
              { kind: "list", items: ["item 1", "item 2", "..."] },
              {
                kind: "paragraph",
                content: "<strong>Une liste numérotée :</strong>",
              },
              {
                kind: "list",
                numbered: true,
                items: ["item 1", "item 2", "..."],
              },
            ],
          },
          {
            kind: "callout",
            blocks: [
              {
                kind: "paragraph",
                content: `<strong>primary (par défaut), avec buttonsGroup :</strong> du texte écrit en HTML, qui accepte du <strong>gras</strong>, de l'<em>italique</em> ou un <a href="${demoUrl}">lien</a>.`,
              },
              {
                kind: "paragraph",
                content: "<strong>Une liste à puces :</strong>",
              },
              { kind: "list", items: ["item 1", "item 2", "..."] },
              {
                kind: "paragraph",
                content: "<strong>Une liste numérotée :</strong>",
              },
              {
                kind: "list",
                numbered: true,
                items: ["item 1", "item 2", "..."],
              },
              {
                kind: "buttonsGroup",
                layout: "horizontal",
                buttons: [
                  { label: "Bouton 1", url: demoUrl },
                  { label: "Bouton 2", url: demoUrl, priority: "secondary" },
                  { label: "Bouton 3", url: demoUrl, priority: "tertiary" },
                ],
              },
            ],
          },
          {
            kind: "callout",
            variant: "secondary",
            blocks: [
              {
                kind: "paragraph",
                content: `<strong>secondary, avec buttonsGroup :</strong> du texte écrit en HTML, qui accepte du <strong>gras</strong>, de l'<em>italique</em> ou un <a href="${demoUrl}">lien</a>.`,
              },
              {
                kind: "paragraph",
                content: "<strong>Une liste à puces :</strong>",
              },
              { kind: "list", items: ["item 1", "item 2", "..."] },
              {
                kind: "paragraph",
                content: "<strong>Une liste numérotée :</strong>",
              },
              {
                kind: "list",
                numbered: true,
                items: ["item 1", "item 2", "..."],
              },
              {
                kind: "buttonsGroup",
                layout: "horizontal",
                buttons: [
                  { label: "Bouton 1", url: demoUrl },
                  { label: "Bouton 2", url: demoUrl, priority: "secondary" },
                  { label: "Bouton 3", url: demoUrl, priority: "tertiary" },
                ],
              },
            ],
          },
          {
            kind: "paragraph",
            content: "<strong>divider</strong>",
            marginBottom: "sm",
          },
          {
            kind: "divider",
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: "<strong>marginBottom</strong>",
            marginBottom: "sm",
          },
          {
            kind: "paragraph",
            content: "sm (8px)",
            marginBottom: "sm",
          },
          {
            kind: "paragraph",
            content: "md (16px, par défaut)",
          },
          {
            kind: "paragraph",
            content: "lg (32px)",
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: "bloc suivant",
          },
        ],
        signature: `<strong>[FIXE] signature</strong>
          Toujours après le corps, avant les mentions légales.
          ${defaultSignature(internshipKind)}`,
        legals: `[FIXE] legals
          Toujours en dernier, précédé d'un divider. Le footer vient juste après, automatiquement.`,
        attachmentUrls: [emailAttachements.memoBeneficiary],
      }),
    },
    DEPRECATED_CONVENTION_NOTIFICATION: {
      niceName: "Convention - Obsolète",
      tags: [
        "template:dépreciation demande d'immersion",
        "theme:convention",
        "acteur:candidat",
        "acteur:entreprise",
        "acteur:prescripteur",
        "role:beneficiaire",
        "role:employeurActuel",
        "role:representantLégal",
        "role:representantEntreprise",
        "role:tuteur",
        "role:preValideur",
        "role:valideur",
      ],
      createEmailVariables: ({
        beneficiaryFirstName,
        beneficiaryLastName,
        businessName,
        conventionId,
        dateEnd,
        dateStart,
        deprecationReason,
        immersionProfession,
        internshipKind,
      }) => ({
        subject:
          internshipKind === "immersion"
            ? `Demande d'immersion pour observer l'activité de ${immersionProfession} au sein de ${businessName} obsolète`
            : `Mini Stage - Demande de mini stage pour l'activité de ${immersionProfession} au sein de ${businessName} obsolète`,
        greetings: greetingsWithConventionId(conventionId),
        blocks: [
          {
            kind: "paragraph",
            content: `
      Nous vous informons que la demande ${
        internshipKind === "immersion"
          ? "d'immersion professionnelle"
          : "de mini stage"
      } de ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })} pour réaliser ${
        internshipKind === "immersion"
          ? "une immersion professionnelle"
          : "un mini stage"
      } du ${displayDate(dateStart)} au ${displayDate(dateEnd)} dans l'entreprise ${businessName} est supprimée.
      
      Les raisons en sont: ${deprecationReason}
      `,
          },
        ],
        signature: defaultSignature(internshipKind),
      }),
    },
    DISCUSSION_BENEFICIARY_FOLLOW_UP: {
      niceName: "MER - Candidat - Relance par téléphone",
      tags: [
        "template:mer_candidat_relanceParTelephone",
        "theme:MER",
        "acteur:candidat",
        "role:beneficiaire",
      ],
      createEmailVariables: ({
        businessName,
        beneficiaryFirstName,
        beneficiaryLastName,
        contactFirstName,
        contactLastName,
        contactJob,
        contactPhone,
      }) => ({
        subject: `Toujours pas de réponse de l’entreprise ${businessName} ?`,
        greetings: `Bonjour ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })},`,
        blocks: [
          {
            kind: "paragraph",
            content: `
        Vous avez contacté l’entreprise ${businessName} il y a 15 jours par email pour demander une immersion, mais vous n’avez pas encore reçu de réponse.

        Vous pouvez relancer l’entreprise par téléphone :`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              `Nom de la personne à contacter : ${getFormattedFirstnameAndLastname({ firstname: contactFirstName, lastname: contactLastName })}`,
              ...(contactJob ? [`Fonction : ${contactJob}`] : []),
              `Numéro de téléphone : ${contactPhone}`,
            ],
          },
          {
            kind: "paragraph",
            content:
              "N’hésitez pas à vous présenter brièvement, à rappeler l’objet de votre demande, et à mentionner que vous avez obtenu ces informations via Immersion Facilitée.",
          },
          {
            kind: "highlight",
            content:
              "⚠️ Ces informations sont personnelles et confidentielles. Merci de ne pas les transmettre à d’autres personnes.",
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: `📝 <strong>Besoin de conseils ?</strong>

        Voici un exemple de phrase pour démarrer la conversation :
        « Bonjour, je m'appelle ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })}, je vous contacte car j’ai envoyé une demande d’immersion via Immersion Facilitée il y a quelques jours. Je souhaite découvrir le métier de [nom du métier] dans votre entreprise et je voulais savoir si cela était possible. »`,
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content:
              "N’hésitez pas à nous contacter si vous avez des questions.",
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    DISCUSSION_DEPRECATED_NOTIFICATION_BENEFICIARY: {
      niceName: "Établissement - MER - Clôture automatique pour candidat",
      tags: [
        "template:MER_candidat_clotureAutomatique",
        "theme:MER",
        "acteur:candidat",
        "role:beneficiaire",
      ],
      createEmailVariables: ({
        discussionCreatedAt,
        searchPageUrl,
        beneficiaryFirstName,
        beneficiaryLastName,
        businessName,
      }) => ({
        subject: `Votre demande d’immersion chez ${businessName} a été clôturée`,
        greetings: `Bonjour ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })},`,
        blocks: [
          {
            kind: "paragraph",
            content: `La candidature pour une immersion au sein de l'entreprise ${businessName}, envoyée le ${toDisplayedDate({ date: new Date(discussionCreatedAt) })}, est restée sans réponse pendant plus de 3 mois. Nous l’avons donc automatiquement clôturée afin de garantir des échanges à jour sur Immersion Facilitée.

        <strong>Si vous êtes toujours intéressé(e) par une immersion, nous vous invitons à :</strong>`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "Relancer l'entreprise par téléphone",
              "Rechercher d'autres opportunités d'immersion",
            ],
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Rechercher des offres d'immersion",
            url: searchPageUrl,
            marginBottom: "lg",
          },
          {
            kind: "highlight",
            content:
              "Si vous avez signé une convention avec l'entreprise entre-temps, vous pouvez ne pas tenir compte de ce message.",
          },
          {
            kind: "paragraph",
            content: `
        N'hésitez pas à nous contacter si vous avez des questions.

        `,
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    DISCUSSION_DEPRECATED_NOTIFICATION_ESTABLISHMENT: {
      niceName: "Établissement - MER - Clôture automatique pour entreprise",
      tags: [
        "template:MER_etablissement_clotureAutomatique",
        "acteur:entreprise",
        "theme:MER",
        "role:admin",
        "role:contact",
      ],
      createEmailVariables: ({
        beneficiaryFirstName,
        beneficiaryLastName,
        discussionCreatedAt,
        establishmentDashboardUrl,
        businessName,
      }) => ({
        subject: `La candidature de ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })} a été clôturée`,
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `La candidature de ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })} pour une immersion au sein de votre entreprise ${businessName}, envoyée le ${toDisplayedDate({ date: new Date(discussionCreatedAt) })}, est restée sans réponse pendant plus de 3 mois. Nous l’avons donc automatiquement clôturée afin de garantir des échanges à jour sur Immersion Facilitée.

        <strong>Nous vous recommandons de :</strong>`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "Mettre à jour votre fiche établissement et vos offres",
              "Répondre rapidement aux prochaines demandes d'immersion",
            ],
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Accéder à votre tableau de bord",
            url: establishmentDashboardUrl,
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: `
        Nous restons disponible pour toute question.

        `,
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    DISCUSSION_EXCHANGE: {
      niceName:
        "Établissement - MER - Échange entre établissement et potentiel bénéficiaire",
      tags: [
        "template:échange établissement potentiel bénéficiaire",
        "theme:MER",
        "role:utilisateurDestinataire",
      ],
      createEmailVariables: ({ subject, htmlContent }) => ({
        subject,
        rawContent: `
          ⚠️ Important : ${transferReplyWarning}
          ${htmlContent}
        `,
      }),
    },
    DISCUSSION_EXCHANGE_FORBIDDEN: {
      niceName: "Établissement - MER - Réponse à candidature impossible",
      tags: [
        "template:réponse candidature impossible",
        "theme:MER",
        "role:utilisateurInitiateur",
      ],
      createEmailVariables: (params) => ({
        subject: "Réponse à la candidature impossible",
        greetings: "Bonjour",
        blocks:
          discussionExchangeForbiddenContents(params)[params.sender][
            params.reason
          ].emailBlocks,
        signature: defaultSignature("immersion"),
      }),
    },
    ESTABLISHMENT_CONTACT_REQUEST_REMINDER: {
      niceName: "Etablissement - Relance mise en relation",
      tags: [
        "template:relance_MER",
        "acteur:entreprise",
        "theme:MER",
        "role:admin",
        "role:contact",
      ],
      createEmailVariables: ({
        appellationLabel,
        beneficiaryReplyToEmail,
        beneficiaryFirstName,
        beneficiaryLastName,
        mode,
        domain,
      }) => ({
        subject: `[Demande d'immersion de ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })}] Ce candidat attend toujours votre réponse.`,
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `<strong>${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })}</strong> vous a contacté il y a ${
              mode === "3days" ? "3" : "7"
            } jours pour une demande d'immersion pour le métier de <strong>${appellationLabel}</strong>.`,
          },
          {
            kind: "paragraph",
            content: `Votre réponse est importante : ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })} a choisi votre entreprise et une immersion peut jouer un rôle clé dans son parcours professionnel.`,
          },
          {
            kind: "paragraph",
            content:
              "Ne tardez pas : répondez-lui directement en utilisant le bouton ci-dessous :",
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: `Répondre à ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName })}`,
            url: `mailto:${beneficiaryReplyToEmail}`,
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: `
        <strong>Vous avez déjà échangé avec lui ou elle ?</strong>

        Indiquez-le dans votre espace entreprise en marquant la candidature comme acceptée ou refusée, cela nous permet de mieux vous accompagner et de tenir à jour le suivi côté candidat.

        <a href="${makeRouteAbsoluteUrl({ route: frontRoutes.establishmentDashboard(), baseUrl: `https://${domain}` })}" class target="_blank">Se connecter à l'espace entreprise</a>


        Si la connexion ne fonctionne pas ou si vous ne recevez pas le lien de réinitialisation du mot de passe, c’est probablement que vous n’avez pas encore créé votre compte.
        Créez-le simplement avec <strong>la même adresse email</strong> que celle utilisée par les candidats pour vous contacter.`,
          },
        ],
        signature: `A très vite sur Immersion Facilitée,
        L'équipe d'Immersion Facilitée`,
      }),
    },
    ESTABLISHMENT_DELETED: {
      niceName: "Établissement - Supprimé",
      tags: [
        "template:suppression entreprise",
        "theme:espaceEntreprise",
        "acteur:entreprise",
        "role:admin",
      ],
      createEmailVariables: ({ businessAddresses, businessName, siret }) => ({
        subject:
          "Votre entreprise a été supprimée de la liste des entreprises accueillantes d'Immersion Facilitée",
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `
        Suite à votre demande de suppression de votre établissement (SIRET ${siret} - ${businessName} - ${businessAddresses[0]}), nous vous confirmons que ce dernier a été supprimé définitivement de la liste des entreprises accueillantes exposées sur Immersion Facilitée.
        `,
          },
        ],
        signature: `Bien cordialement,
        l'équipe d'Immersion Facilitée`,
      }),
    },
    ESTABLISHMENT_BANNED_NOTIFICATION_TO_ESTABLISHMENT_USERS: {
      niceName: "Espace entreprise - Entreprise - Entreprise bannie",
      tags: [
        "template:etablissement banni",
        "acteur:entreprise",
        "theme:espaceEntreprise",
        "role:admin",
        "role:contact",
        "theme:entrepriseBannie",
      ],
      createEmailVariables: ({ businessName, siret }) => ({
        subject: `Information concernant l'accès de ${businessName} à Immersion Facilitée`,
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `Nous vous informons que votre établissement ${businessName} (SIRET : ${siret}) n'a plus accès aux services d'Immersion Facilitée.`,
          },
          {
            kind: "paragraph",
            content: "<strong>Ce qu'il faut savoir :</strong>",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "Votre référencement sur notre site est supprimé.",
              "Vos candidatures et conventions en cours sont annulées.",
              "Vous ne pouvez plus créer de nouvelles conventions d’immersions.",
            ],
          },
          {
            kind: "paragraph",
            content: "<strong>Pourquoi cette décision ?</strong>",
            marginBottom: "sm",
          },
          {
            kind: "paragraph",
            content: `Cette mesure fait suite à des signalements concernant le non-respect des règles de l'immersion.
            Si vous estimez qu'il s'agit d'une erreur, vous pouvez <a href="https://aide.immersion-facile.beta.gouv.fr/fr/" >contacter notre support</a>.`,
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    ESTABLISHMENT_DELETED_NOTIFICATION_TO_BENEFICIARY: {
      niceName: "Établissement - MER - Candidat - Entreprise désinscrite",
      tags: [
        "template:MER_candidat_entrepriseDesinscrite",
        "theme:MER",
        "acteur:candidat",
        "role:beneficiaire",
      ],
      createEmailVariables: ({
        discussionCreatedAt,
        searchPageUrl,
        beneficiaryFirstName,
        beneficiaryLastName,
        businessName,
      }) => ({
        subject: `Votre demande d’immersion chez ${businessName} a été clôturée`,
        greetings: `Bonjour ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })},`,
        blocks: [
          {
            kind: "paragraph",
            content: `La candidature pour une immersion au sein de l'entreprise ${businessName}, envoyée le ${toDisplayedDate({ date: new Date(discussionCreatedAt) })}, a été clôturée car l'entreprise s'est désinscrite d'Immersion Facilitée.

        <strong>Si vous êtes toujours intéressé(e) par une immersion, nous vous invitons à rechercher d'autres opportunités :</strong>`,
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Rechercher des offres d'immersion",
            url: searchPageUrl,
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: `
        N'hésitez pas à nous contacter si vous avez des questions.

        `,
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    ESTABLISHMENT_BANNED_NOTIFICATION_TO_BENEFICIARY: {
      niceName: "Établissement - MER - Candidat - Entreprise bannie",
      tags: [
        "template:etablissement banni",
        "theme:MER",
        "acteur:candidat",
        "role:beneficiaire",
        "theme:entrepriseBannie",
      ],
      createEmailVariables: ({
        businessName,
        beneficiaryFirstName,
        beneficiaryLastName,
        immersionBaseUrl,
      }) => ({
        subject: `Information concernant votre demande auprès de ${businessName}`,
        greetings: `Bonjour${beneficiaryFirstName || beneficiaryLastName ? ` ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })}` : ""},`,
        blocks: [
          {
            kind: "paragraph",
            content: `
        Vous avez une candidature ou une convention en cours avec l'entreprise ${businessName}.

        Nous vous informons que cette entreprise a été bannie de notre site car elle ne respectait pas la législation en matière d'immersion. Par conséquent, votre démarche ne peut pas continuer.

        <strong>Ce que cela implique pour vous :</strong>`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "<strong>Si vous aviez une candidature en cours :</strong> Celle-ci est désormais suspendue. Vous ne pouvez plus échanger avec cette entreprise.",
              "<strong>Si vous aviez une convention en cours :</strong> Veuillez contacter rapidement votre conseiller pour procéder à son annulation.",
            ],
          },
          {
            kind: "paragraph",
            content: "<strong>Comment rebondir ?</strong>",
            marginBottom: "sm",
          },
          {
            kind: "paragraph",
            content:
              "Ne vous découragez pas ! De nombreuses autres entreprises sont prêtes à vous accueillir. Si vous souhaitez toujours réaliser une immersion, vous pouvez :",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "Rechercher d'autres immersions sur notre site.",
              "Contacter votre conseiller pour vous aider dans vos recherches.",
            ],
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Voir les offres d'immersion",
            url: makeRouteAbsoluteUrl({
              route: frontRoutes.search(),
              baseUrl: immersionBaseUrl,
            }),
            marginBottom: "lg",
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    ESTABLISHMENT_BANNED_NOTIFICATION_TO_VALIDATOR_AND_PREVALIDATOR: {
      niceName:
        "Convention - Prescripteurs - EntrepriseBannieConventionValidée",
      tags: [
        "template:entrepriseBannieConventionValidée",
        "theme:convention",
        "acteur:prescripteur",
        "role:conseillerFTlié",
        "role:valideur",
        "role:preValideur",
        "theme:entrepriseBannie",
      ],
      createEmailVariables: ({
        conventionId,
        businessName,
        beneficiaryFirstName,
        beneficiaryLastName,
        immersionBaseUrl,
      }) => ({
        subject: `Urgent : Entreprise bannie - Convention à revoir pour ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })}`,
        greetings: greetingsWithConventionId(conventionId),
        blocks: [
          {
            kind: "paragraph",
            content: `
        Nous vous contactons car une convention d'immersion a été validée pour ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })} au sein de l'entreprise ${businessName}.

        Nous vous informons que <strong>cette entreprise a été bannie de notre plateforme</strong> suite à des signalements, car elle ne respectait pas la législation ou le cadre bienveillant exigé en matière d'immersion.

        <strong>Que pouvez-vous faire ?</strong>`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "<strong>Si l'immersion n'a pas encore commencé :</strong> Nous vous recommandons fortement de procéder à l'annulation de cette convention afin de protéger le bénéficiaire.",
              "<strong>Si l'immersion est actuellement en cours :</strong> Nous vous conseillons de contacter le bénéficiaire dans les plus brefs délais pour faire un point sur sa situation au sein de l'établissement. S'il s'avère que les conditions d'accueil ne sont pas respectées, vous pouvez procéder à une rupture anticipée de l’immersion.",
            ],
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Voir la convention",
            url: makeRouteAbsoluteUrl({
              route: frontRoutes.manageConventionConnectedUser({
                conventionId,
              }),
              baseUrl: immersionBaseUrl,
            }),
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: `
        Le bénéficiaire a également reçu un email l'informant que l'entreprise a été bannie de notre site et lui demandant de se rapprocher de vous pour annuler sa démarche.
        Nous restons à votre entière disposition si vous avez des questions concernant cette situation exceptionnelle.

        `,
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    ESTABLISHMENT_LEAD_REMINDER: {
      niceName: "Establishment Lead - Premier rappel d'inscription",
      tags: [
        "template:relance inscription prospect",
        "theme:acquisitionEntreprise",
        "acteur:entreprise",
        "role:representantEntreprise",
      ],
      createEmailVariables: ({
        businessName,
        registerEstablishmentShortLink,
        unsubscribeToEmailShortLink,
      }) => ({
        subject:
          "Votre Immersion s'est bien passée ? Accueillez d'autres candidats quand vous le voulez !",
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `
        Nous sommes ravis que votre entreprise ${businessName} ait choisi l'immersion professionnelle pour faire découvrir votre métier et votre établissement.

        Préparez dès maintenant l'accueil de votre prochain candidat en devenant entreprise accueillante sur le site Immersion Facilitée.

        Être entreprise accueillante vous permet de gérer votre visibilité sur la plateforme pour recevoir des demandes d'immersion, à votre rythme, et en fonction de vos disponibilités.

        Devenez entreprise accueillante dès aujourd'hui.`,
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "S'inscrire en 2 minutes !",
            url: registerEstablishmentShortLink,
            marginBottom: "lg",
          },
          {
            kind: "highlight",
            content:
              "Pour gagner du temps lors de l’inscription, utilisez la même adresse email que celle indiquée dans la convention d’immersion. Certaines informations de votre entreprise pourront ainsi être préremplies automatiquement.",
          },
        ],
        signature: defaultSignature("immersion"),
        legals: `<a href=${unsubscribeToEmailShortLink}>Je ne souhaite pas devenir entreprise accueillante</a>`,
      }),
    },
    ESTABLISHMENT_USER_RIGHTS_ADDED: {
      niceName: "Compte - Etablissement - Ajout d’un utilisateur",
      tags: [
        "template:compte_etablissement_ajoutUtilisateur",
        "theme:espaceEntreprise",
        "acteur:entreprise",
        "role:admin",
        "role:contact",
      ],
      createEmailVariables: ({
        businessName,
        role,
        firstName,
        lastName,
        triggeredByUserFirstName,
        triggeredByUserLastName,
        immersionBaseUrl,
      }) => ({
        subject: `Votre accès ${businessName} sur Immersion Facilitée`,
        greetings: `Bonjour ${firstName && lastName ? getFormattedFirstnameAndLastname({ firstname: firstName, lastname: lastName }) : ""},`,
        blocks: [
          {
            kind: "paragraph",
            content: `
          Vous avez été ajouté(e) comme ${role === "establishment-admin" ? "administrateur" : "contact"} sur Immersion Facilitée pour l’établissement ${businessName} par ${getFormattedFirstnameAndLastname({ firstname: triggeredByUserFirstName, lastname: triggeredByUserLastName })}.

          ${
            role === "establishment-admin"
              ? "L’administrateur accède aux conventions, aux candidatures (lecture et réponse) et peut gérer la fiche entreprise et les utilisateurs de l’établissement."
              : "Le contact accède aux conventions et aux candidatures (lecture et réponse) de l’établissement."
          }

          Créez votre compte dès maintenant pour accéder à votre espace :
        `,
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Créer mon compte",
            url: makeRouteAbsoluteUrl({
              route: frontRoutes.establishmentDashboard(),
              baseUrl: immersionBaseUrl,
            }),
            marginBottom: "lg",
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    ESTABLISHMENT_USER_RIGHTS_UPDATED: {
      niceName: "Compte - Etablissement - Modification d’un utilisateur",
      tags: [
        "template:compte_etablissement_modificationUtilisateur",
        "theme:espaceEntreprise",
        "acteur:entreprise",
        "role:admin",
        "role:contact",
      ],
      createEmailVariables: ({
        businessName,
        updatedRole,
        firstName,
        lastName,
        triggeredByUserFirstName,
        triggeredByUserLastName,
      }) => ({
        subject: "Votre rôle sur Immersion Facilitée a été mis à jour",
        greetings: `Bonjour ${getFormattedFirstnameAndLastname({ firstname: firstName, lastname: lastName })},`,
        blocks: [
          {
            kind: "paragraph",
            content: `
          Votre rôle sur Immersion Facilitée pour l'établissement <strong>${businessName}</strong> a été modifié par ${getFormattedFirstnameAndLastname({ firstname: triggeredByUserFirstName, lastname: triggeredByUserLastName })}.
          
          <strong>Votre nouveau rôle :</strong> ${updatedRole === "establishment-admin" ? "Administrateur" : "Contact"}
          
          ${
            updatedRole
              ? `L'administrateur accède aux conventions, aux candidatures (lecture et réponse) et peut gérer la fiche entreprise et les utilisateurs de l'établissement.`
              : `Le contact accède aux conventions et aux candidatures (lecture et réponse) de l'établissement.`
          }

          Si cette modification ne vous semble pas justifiée, contactez ${getFormattedFirstnameAndLastname({ firstname: triggeredByUserFirstName, lastname: triggeredByUserLastName })} ou notre support.
        `,
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    ESTABLISHMENT_USER_RIGHTS_STATUS_UPDATED: {
      niceName: "Espace Entreprise - Entreprise - Statut demande rattachement",
      tags: [
        "template:compte_etablissement_statutRattachement",
        "theme:espaceEntreprise",
        "acteur:entreprise",
        "role:admin",
        "role:contact",
      ],
      createEmailVariables: ({
        businessName,
        firstName,
        lastName,
        updatedStatus,
        immersionBaseUrl,
      }) => {
        const userFullName =
          firstName && lastName
            ? ` ${getFormattedFirstnameAndLastname({ firstname: firstName, lastname: lastName })}`
            : "";
        return {
          subject: `Mise à jour de votre accès à l'entreprise ${businessName}`,
          greetings: `Bonjour${userFullName},`,
          blocks: [
            {
              kind: "paragraph",
              content: `
          Un administrateur de l'entreprise ${businessName} a traité votre demande de rattachement
          <strong>Statut de votre demande : </strong>${updatedStatus === "ACCEPTED" ? "Acceptée" : "Refusée"}
         
         ${updatedStatus === "ACCEPTED" ? "Félicitations ! Vous pouvez désormais accéder aux conventions et aux candidatures de l'espace de l'entreprise." : "Votre demande n'a pas été accepté. Si vous pensez qu'il s'agit d'une erreur, nous vous invitons à contacter directement l'administrateur de l'établissement au sein de votre structure."}
        `,
              marginBottom: updatedStatus === "ACCEPTED" ? "lg" : "md",
            },
            ...(updatedStatus === "ACCEPTED"
              ? [
                  {
                    kind: "button",
                    label: "Accéder à mon espace",
                    url: makeRouteAbsoluteUrl({
                      route: frontRoutes.establishmentDashboard(),
                      baseUrl: immersionBaseUrl,
                    }),
                    marginBottom: "lg",
                  } satisfies EmailBlock,
                ]
              : []),
          ],
          signature: defaultSignature("immersion"),
        };
      },
    },

    IC_USER_REGISTRATION_TO_AGENCY_REJECTED: {
      niceName: "ProConnect - Rejet de rattachement a une agence",
      tags: [
        "template:rejet de rattachement a une agence",
        "theme:espacePrescripteur",
        "acteur:prescripteur",
        "role:utilisateurDestinataire",
      ],
      createEmailVariables: ({ agencyName, justification }) => ({
        subject:
          "Immersion Facilitée - Refus de la demande d’accès au tableau de bord",
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `<strong>Votre demande d’accès au tableau de bord a été rejetée.</strong>

        Votre demande d'accès au tableau de bord des conventions d'immersion de la structure : ${agencyName} a été refusée par l'administrateur d'Immersion Facilitée pour les raisons suivantes : ${justification}. 
      `,
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    IC_USER_RIGHTS_HAS_CHANGED: {
      niceName: "ProConnect - Changement de droit sur agence",
      tags: [
        "template:activation BO prescripteur",
        "theme:espacePrescripteur",
        "acteur:prescripteur",
        "role:utilisateurDestinataire",
      ],
      createEmailVariables: ({
        agencyName,
        isNotifiedByEmail,
        roles,
        firstName,
        lastName,
        email,
      }) => ({
        subject:
          "Immersion Facilitée - Activation de l’accès au back office de votre structure",
        greetings: `Bonjour ${getFormattedFirstnameAndLastname({ firstname: firstName, lastname: lastName })},`,
        blocks: [
          {
            kind: "paragraph",
            content: `
        Vous pouvez désormais accéder au tableau de bord de votre structure&nbsp: ${agencyName}.

        <strong>Voici le récapitulatif de votre profil utilisateur :</strong>`,
            marginBottom: "sm",
          },
          makeUserInfoCallout(
            firstName,
            lastName,
            email,
            roles,
            isNotifiedByEmail,
            agencyName,
          ),
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    LOGIN_BY_EMAIL_REQUESTED: {
      niceName: "Connexion - Lien magique",
      tags: [
        "template:connexion_lienMagique",
        "theme:authentification",
        "role:utilisateurInitiateur",
      ],
      createEmailVariables: ({ loginLink, fullname, expiresAt }) => {
        const displayedExpiresAt = toDisplayedParisTime({
          date: new Date(expiresAt),
        });

        return {
          subject: `Votre lien de connexion à Immersion Facilitée, valable jusqu’à ${displayedExpiresAt}`,
          greetings: `Bonjour ${fullname ?? ""},`,
          blocks: [
            {
              kind: "paragraph",
              content: `Voici votre lien de connexion à Immersion Facilitée.
          Cliquez sur le bouton ci-dessous pour accéder à votre espace :`,
              marginBottom: "lg",
            },
            {
              kind: "button",
              label: "Se connecter",
              url: loginLink,
              marginBottom: "lg",
            },
            {
              kind: "paragraph",
              content: `
          Ce lien est valable jusqu’à ${displayedExpiresAt} et ne peut être utilisé qu’une seule fois.
          
          Si vous n’êtes pas à l’origine de cette demande, vous pouvez ignorer ce message.
        `,
            },
          ],
          signature: `
          À bientôt,
          L’équipe Immersion Facilitée
        `,
        };
      },
    },
    LINK_RENEWAL: {
      niceName: "Renouvellement de lien",
      tags: ["template:renouvellement de lien", "role:utilisateurInitiateur"],
      createEmailVariables: ({ conventionId, internshipKind, link }) => ({
        subject: "Voici votre nouveau lien",

        greetings: conventionId
          ? greetingsWithConventionId(conventionId)
          : "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `
      Vous venez de demander le renouvellement d'un lien sur Immersion Facilitée. 
      Veuillez le trouver ci-dessous :
      `,
            marginBottom: "lg",
          },
          {
            kind: "button",
            url: link,
            label: "Mon lien renouvelé",
            marginBottom: "lg",
          },
          {
            kind: "highlight",
            content:
              "Si vous n'êtes pas à l'origine de cette demande, veuillez contacter notre équipe.",
          },
        ],
        signature: defaultSignature(internshipKind),
      }),
    },
    MAGIC_LINK_RENEWAL: {
      niceName: "Renouvellement de lien",
      tags: ["template:renouvellement de lien", "role:utilisateurInitiateur"],
      createEmailVariables: ({ conventionId, internshipKind, link }) => ({
        subject: "Voici votre nouveau lien",

        greetings: conventionId
          ? greetingsWithConventionId(conventionId)
          : "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `
      Vous venez de demander le renouvellement d'un lien sur Immersion Facilitée. 
      Veuillez le trouver ci-dessous :
      `,
            marginBottom: "lg",
          },
          {
            kind: "button",
            url: link,
            label: "Mon lien renouvelé",
            marginBottom: "lg",
          },
          {
            kind: "highlight",
            content:
              "Si vous n'êtes pas à l'origine de cette demande, veuillez contacter notre équipe.",
          },
        ],
        signature: defaultSignature(internshipKind),
      }),
    },
    NEW_CONVENTION_CONFIRMATION_REQUEST_SIGNATURE: {
      niceName: "Convention - Demande de signature",
      tags: [
        "template:demande signature demande de convention",
        "theme:convention",
        "acteur:candidat",
        "acteur:entreprise",
        "role:beneficiaire",
        "role:employeurActuel",
        "role:representantLégal",
        "role:representantEntreprise",
      ],
      createEmailVariables: ({
        agencyLogoUrl,
        beneficiaryName,
        conventionId,
        internshipKind,
        conventionSignatureLink,
        signatoryEmail,
        signatoryPhoneNumber,
        signatoryName,
        renewed,
      }) => {
        const conventionKindLabel =
          internshipKind === "immersion" ? "d'immersion" : "de mini stage";
        return {
          subject:
            internshipKind === "immersion"
              ? "Signez votre convention d'immersion sur Immersion Facilitée"
              : "Signez votre convention de mini stage sur Immersion Facilitée",
          greetings: greetingsWithConventionId(conventionId, signatoryName),
          blocks: [
            {
              kind: "paragraph",
              content: `${
                renewed
                  ? `<strong>Un renouvellement de la convention ${conventionKindLabel} n°${renewed.from} pour ${beneficiaryName} est prêt à être signé.</strong>`
                  : `<strong>Une demande de convention ${conventionKindLabel} pour ${beneficiaryName} est prête à être signée.</strong>`
              }`,
              marginBottom: "sm",
            },
            {
              kind: "button",
              url: conventionSignatureLink,
              label: "Se connecter et signer la convention",
              marginBottom: "lg",
            },
            ...otpAccessBlocks({
              email: signatoryEmail,
              phoneNumber: signatoryPhoneNumber,
            }),
            {
              kind: "highlight",
              content: `⚠️ Attention, ne démarrez pas ${
                internshipKind === "immersion" ? "l'immersion" : "le mini-stage"
              } avant d'avoir reçu la validation du conseiller. Sans cette validation, vous ne bénéficiez pas de couverture en cas d'accident.`,
            },
            {
              kind: "paragraph",
              content: `Vous recevrez un email lorsque la demande aura été traitée par ${
                internshipKind === "immersion"
                  ? "le conseiller"
                  : "le conseiller de la Chambre consulaire ayant émis la convention"
              }.

          `,
            },
          ],
          signature: defaultSignature(internshipKind),

          attachmentUrls:
            internshipKind === "immersion"
              ? [emailAttachements.memoBeneficiary]
              : undefined,
          agencyLogoUrl,
        };
      },
    },
    NEW_CONVENTION_CONFIRMATION_REQUEST_SIGNATURE_AFTER_MODIFICATION: {
      niceName: "Convention - Demande de signature après modification",
      tags: [
        "template:demande signature demande de convention après modification",
        "theme:convention",
        "acteur:candidat",
        "acteur:entreprise",
        "role:beneficiaire",
        "role:employeurActuel",
        "role:representantLégal",
        "role:representantEntreprise",
      ],
      createEmailVariables: ({
        agencyLogoUrl,
        beneficiaryFirstName,
        beneficiaryLastName,
        businessName,
        conventionId,
        conventionSignatureLink,
        internshipKind,
        justification,
        signatoryFirstName,
        signatoryLastName,
      }) => ({
        subject:
          internshipKind === "immersion"
            ? "Pour action : demande de convention modifiée, signez la nouvelle version"
            : "Pour action : demande de mini stage modifiée, signez la nouvelle version",
        greetings: `
        <strong>Identifiant de la convention : ${conventionId}</strong>
        
        Bonjour ${getFormattedFirstnameAndLastname({ firstname: signatoryFirstName, lastname: signatoryLastName })},`,
        blocks: [
          {
            kind: "paragraph",
            content: `La demande de convention pour ${
              internshipKind === "immersion" ? "l'immersion" : "le mini stage"
            } de ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })} au sein de ${businessName} vient d'être modifiée.
        
        <strong>Les modifications sont&nbsp;:</strong>
        ${justification}
        
        Votre signature sur la première demande de convention a donc été annulée.`,
            marginBottom: "lg",
          },
          {
            kind: "button",
            url: conventionSignatureLink,
            label: "Signer ou modifier la demande",
            marginBottom: "lg",
          },
          {
            kind: "highlight",
            content: `Attention, ne démarrez pas votre immersion tant que vous n'avez pas reçu la validation de votre conseiller ! Vous n'auriez pas de couverture en cas d'accident.`,
          },
          {
            kind: "paragraph",
            content: `
        La décision de votre conseiller vous sera transmise par mail.

        `,
          },
        ],
        signature: defaultSignature(internshipKind),

        agencyLogoUrl,
      }),
    },
    NEW_ESTABLISHMENT_CREATED_CONTACT_CONFIRMATION: {
      niceName: "Inscription - Entreprise - Référencement réussi",
      tags: [
        "template:inscription_entreprise_referencementReussi",
        "theme:espaceEntreprise",
        "acteur:entreprise",
        "role:admin",
      ],
      createEmailVariables: ({
        businessName,
        businessAddresses,
        appelationLabels,
      }) => ({
        subject: `Votre entreprise ${businessName} est désormais prête à accueillir des immersions !`,
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `
      Félicitations ! Vous venez d'enregistrer l'entreprise ${businessName} sur Immersion Facilitée pour accueillir des immersions professionnelles.      

      <strong>👤 Votre rôle en tant qu'administrateur</strong>

      Vous êtes maintenant admin de l'entreprise. À ce titre, vous pouvez :`,
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "gérer les informations et les offres de l'entreprise ;",
              "suivre les demandes d'immersion ;",
              "accéder aux conventions ;",
              "ajouter ou retirer des administrateurs et des contacts.",
            ],
          },
          {
            kind: "paragraph",
            content: `Les contacts peuvent consulter les conventions et les candidatures de l'entreprise, et y répondre.`,
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Découvrir nos conseils pour démarrer",
            url: "https://pages.immersion-facile.beta.gouv.fr/ressources-entreprises/fiche-conseil-entreprise/",
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: `<strong>🏢 Votre entreprise</strong>

      Votre entreprise apparaîtra dans les résultats de recherche correspondant aux critères suivants :`,
          },
          {
            kind: "paragraph",
            content: "<strong>Métier(s) :</strong>",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: appelationLabels,
          },
          {
            kind: "paragraph",
            content: "<strong>Lieu(x) d'immersion :</strong>",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: businessAddresses,
          },
          {
            kind: "paragraph",
            content: `Pour ces demandes, il n'est pas nécessaire de demander un CV. L'objectif est simplement de passer quelques jours ensemble pour une découverte réciproque. 

      Si une immersion se passe bien et que vous souhaitez aller plus loin, un conseiller emploi pourra vous accompagner et, si besoin, proposer un plan de formation sur mesure.
      `,
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    POLE_EMPLOI_ADVISOR_ON_CONVENTION_FULLY_SIGNED: {
      niceName:
        "Convention - Entièrement signée à traiter par le conseiller France Travail lié",
      tags: [
        "template:immersion à étudier (mail conseiller)",
        "theme:convention",
        "acteur:prescripteur",
        "role:preValideur",
      ],
      createEmailVariables: ({
        advisorFirstName,
        advisorLastName,
        agencyLogoUrl,
        beneficiaryEmail,
        beneficiaryFirstName,
        beneficiaryLastName,
        businessName,
        conventionId,
        dateEnd,
        dateStart,
        manageConventionLink,
        immersionAddress,
      }) => ({
        subject: `Pour action : la demande de convention d'immersion envoyée par ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })} est totalement signée. À vous de la valider !`,
        greetings: greetingsWithConventionId(
          conventionId,
          getFormattedFirstnameAndLastname({
            firstname: advisorFirstName,
            lastname: advisorLastName,
          }),
        ),
        blocks: [
          {
            kind: "paragraph",
            content: `
      <strong>La demande d'immersion de ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })} est signée.
      À vous de l'étudier !</strong>`,
            marginBottom: "lg",
          },
          {
            kind: "button",
            url: manageConventionLink,
            label: "Voir la demande",
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: `
      Vous pouvez demander des modifications ou la refuser, si nécessaire  ou la valider si cette demande correspond au projet de ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })}, ${beneficiaryEmail}.
      
      N'hésitez pas à le joindre ou à appeler l'entreprise. Leurs coordonnées sont présentes dans la demande de convention.`,
          },
          {
            kind: "list",
            items: [
              `<strong>Dates de l'immersion :</strong> du ${displayDate(dateStart)} au ${displayDate(dateEnd)}`,
              `<strong>Entreprise d'accueil :</strong> ${businessName}, ${immersionAddress}`,
            ],
          },
        ],
        signature: defaultSignature("immersion"),

        attachmentUrls: [emailAttachements.memoAgencyGeneral],
        agencyLogoUrl,
      }),
    },
    REJECTED_CONVENTION_NOTIFICATION: {
      niceName: "Convention - Rejetée",
      tags: [
        "template:refus demande d'immersion",
        "theme:convention",
        "acteur:candidat",
        "acteur:entreprise",
        "acteur:prescripteur",
        "role:beneficiaire",
        "role:employeurActuel",
        "role:representantLégal",
        "role:representantEntreprise",
        "role:tuteur",
        "role:preValideur",
        "role:valideur",
      ],
      createEmailVariables: ({
        agencyLogoUrl,
        agencyName,
        beneficiaryFirstName,
        beneficiaryLastName,
        businessName,
        conventionId,
        immersionProfession,
        internshipKind,
        rejectionReason,
        signature,
      }) => ({
        subject:
          internshipKind === "immersion"
            ? `Refus de la demande d'immersion pour observer l'activité de ${immersionProfession} au sein de ${businessName}`
            : `Mini Stage - Refus de la demande de mini stage pour l'activité de ${immersionProfession} au sein de ${businessName}`,
        greetings: greetingsWithConventionId(conventionId),
        blocks: [
          {
            kind: "paragraph",
            content: `
      Nous vous informons que la demande ${
        internshipKind === "immersion"
          ? "d'immersion professionnelle"
          : "de mini stage"
      } de ${getFormattedFirstnameAndLastname({ firstname: beneficiaryFirstName, lastname: beneficiaryLastName })} dans l'entreprise ${businessName} a été refusée par ${agencyName}.
      
      <strong>Les raisons sont&nbsp;:</strong>
      ${rejectionReason}       
      
      Vous pouvez vous rapprocher de votre conseiller${
        internshipKind === "immersion"
          ? ""
          : " de la Chambre consulaire ayant émis la convention"
      } pour en échanger.      
      `,
          },
        ],
        signature: `Bien cordialement,
      ${signature}`,
        agencyLogoUrl,
      }),
    },
    REQUEST_OTP_CODE: {
      niceName: "Authentification - Tous - Code d'authentification OTP",
      tags: [
        "template:authentificationOTPCode",
        "theme:authentification",
        "acteur:candidat",
        "acteur:entreprise",
        "role:beneficiaire",
        "role:employeurActuel",
        "role:representantLégal",
        "role:representantEntreprise",
      ],
      createEmailVariables: ({ otpCode }) => ({
        subject: `Immersion Facilitée - Votre code de vérification : ${otpCode}`,
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content:
              "Voici votre code de vérification temporaire pour Immersion Facilitée :",
          },
          {
            kind: "paragraph",
            content: `<strong>${otpCode}</strong>`,
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: "<strong>Comment l’utiliser :</strong>",
            marginBottom: "sm",
          },
          {
            kind: "list",
            numbered: true,
            items: [
              "Copiez le code ci-dessus.",
              "Revenez sur la page Immersion Facilitée ouverte dans votre navigateur, à l’étape « Saisissez votre code ».",
              "Collez le code dans le champ. Il est vérifié automatiquement, sans avoir à cliquer sur un bouton.",
            ],
            marginBottom: "lg",
          },
          {
            kind: "highlight",
            content: `Ce code est valable ${OTP_CHALLENGE_DURATION_IN_MINUTES} minutes et ne peut être utilisé qu’une seule fois.`,
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content:
              "<strong>Vous avez fermé la page ?</strong> Cliquez de nouveau sur le bouton du mail que vous avez reçu, puis demandez un nouveau code.",
          },
          {
            kind: "paragraph",
            content:
              "Si vous n’êtes pas à l’origine de cette demande, ignorez ce message : personne ne pourra agir sans ce code. L’équipe Immersion Facilitée ne vous demandera jamais de le communiquer.",
          },
        ],
        signature: defaultSignature(),
      }),
    },
    SHARE_CONVENTION_DRAFT_RECIPIENT: {
      niceName: "Convention - Partage du formulaire par lien",
      tags: [
        "template:partage de convention",
        "theme:convention",
        "role:utilisateurDestinataire",
      ],
      createEmailVariables: ({
        additionalDetails,
        conventionDraftId,
        conventionFormUrl,
        internshipKind,
      }) => ({
        subject: `${
          internshipKind ? "Immersion Facilitée" : "Mini Stage"
        } - Pour action : une demande de convention préremplie vous est transmise pour que vous la complétiez`,
        greetings: greetingsWithConventionDraftId(conventionDraftId),
        blocks: [
          {
            kind: "paragraph",
            content: `
        <strong>Une demande de convention ${
          internshipKind === "immersion" ? "d'immersion" : "de mini stage"
        } doit être complétée ${additionalDetails ? ":" : ""}</strong>
        ${
          additionalDetails
            ? `
          ${additionalDetails}
        `
            : ""
        }
        Vous pouvez désormais accéder à la demande pendant 30 jours grâce au lien ci-dessous :
      `,
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Compléter la demande",
            url: conventionFormUrl,
            marginBottom: "lg",
          },
        ],
        signature: defaultSignature(internshipKind),
      }),
    },
    SHARE_CONVENTION_DRAFT_SENDER: {
      niceName: "Convention - Brouillon de convention",
      tags: [
        "template:convention_brouillonConvention",
        "theme:convention",
        "role:utilisateurInitiateur",
      ],
      createEmailVariables: ({
        conventionDraftId,
        conventionFormUrl,
        internshipKind,
      }) => ({
        subject: "Votre brouillon de convention",
        greetings: greetingsWithConventionDraftId(conventionDraftId),
        blocks: [
          {
            kind: "paragraph",
            content: `
Vous avez demandé à recevoir le lien vers votre brouillon de convention. Vous pouvez désormais y accéder pendant 30 jours grâce au lien ci-dessous :
      `,
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Mon brouillon de convention",
            url: conventionFormUrl,
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content: `
        Si vous avez choisi de partager la convention avec une autre personne pour vous aider à la remplir, elle recevra également ce lien et pourra compléter les informations nécessaires.
        
Vous pouvez reprendre votre demande quand vous le souhaitez. Si vous avez la moindre question, notre équipe reste à votre écoute.
        `,
          },
        ],
        signature: defaultSignature(internshipKind),
      }),
    },
    SIGNEE_HAS_SIGNED_CONVENTION: {
      niceName: "Convention - Confirmation de signature",
      tags: [
        "template:confirmation de signature de convention",
        "theme:convention",
        "role:utilisateurInitiateur",
      ],
      createEmailVariables: ({
        agencyLogoUrl,
        conventionId,
        manageConventionLink,
        internshipKind,
        signedAt,
        agencyName,
      }) => ({
        subject:
          internshipKind === "immersion"
            ? `Confirmation de signature de l'immersion - ${conventionId}`
            : `Mini Stage - Confirmation de signature du mini stage - ${conventionId}`,
        greetings: greetingsWithConventionId(conventionId),
        blocks: [
          {
            kind: "paragraph",
            content: `
      Nous confirmons que vous avez signé ${
        internshipKind === "immersion"
          ? "la convention d'immersion professionnelle"
          : "la convention de mini stage "
      } le ${
        isStringDate(signedAt)
          ? toDisplayedDate({
              date: new Date(signedAt),
              withHours: true,
            })
          : "DATE INVALIDE"
      }.
      `,
            marginBottom: "lg",
          },
          {
            kind: "button",
            url: manageConventionLink,
            label: "Voir l'état de ma demande",
            marginBottom: "lg",
          },
          {
            kind: "highlight",
            content: `
        Attention. Votre convention est en cours d'examen.
        Avant de débuter ${
          internshipKind === "immersion" ? "l'immersion" : "le mini stage"
        }, veuillez vous assurer que la convention a bien été validée par un conseiller de la structure d'accompagnement du bénéficiaire (${agencyName}).
        Vous recevrez une notification lorsque ce sera fait.`,
          },
          {
            kind: "paragraph",
            content: "Dans le cas contraire, il y a des risques :",
          },
          {
            kind: "list",
            items: [
              "Risque juridique pour l’entreprise : elle s’expose à des sanctions en cas de contrôle par l’inspection du travail. Sans convention, l'immersion pourrait être considérée comme du travail dissimulé.",
              "Absence de protection pour le candidat : il ne bénéficiera pas de couverture sociale pour les accidents de travail ou les maladies professionnelles liées à l’activité de l’entreprise. En cas d’accident, il pourrait se retrouver sans indemnisation de la sécurité sociale.",
            ],
          },
        ],
        signature: defaultSignature(internshipKind),

        agencyLogoUrl,
      }),
    },
    ESTABLISHMENT_REENGAGEMENT_SUGGESTION: {
      niceName: "Établissement - Suggestion de mise à jour",
      tags: [
        "template:mise à jour fiche entreprise",
        "theme:espaceEntreprise",
        "acteur:entreprise",
        "role:admin",
      ],
      createEmailVariables: ({ businessName }) => ({
        subject:
          "Devenez une Super Entreprise et gagnez en visibilité sur Immersion Facilitée !",
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: `Votre entreprise <strong>${businessName}</strong> fait déjà partie des entreprises accueillantes sur Immersion Facilitée, merci pour votre engagement !`,
          },
          {
            kind: "paragraph",
            content: "🌟 <strong>Devenez une Super Entreprise</strong>",
            marginBottom: "sm",
          },
          {
            kind: "paragraph",
            content:
              "Les entreprises les plus actives peuvent désormais obtenir le <strong>label “Super Entreprise”</strong>. Ce label :",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "valorise votre engagement RSE,",
              "vous fait remonter en tête des résultats de recherche,",
              "et renforce votre attractivité auprès des candidats",
            ],
          },
          {
            kind: "paragraph",
            content:
              "Une belle reconnaissance pour votre implication dans la découverte des métiers et de l’inclusion !",
          },
          {
            kind: "paragraph",
            content:
              "🎥 <strong>Webinaire : “Comment devenir une Super Entreprise ?”</strong>",
            marginBottom: "sm",
          },
          {
            kind: "paragraph",
            content: "Découvrez comment :",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "obtenir le label “Super Entreprise” engagée",
              "booster la visibilité de vos offres d’immersion",
              "utiliser tout le potentiel de votre espace entreprise",
            ],
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Je m'inscris au webinaire",
            url: "https://app.livestorm.co/immersion-facilitee/session-express-boost",
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content:
              "💡 <strong>Au quotidien, votre espace Immersion Facilitée vous permet de :</strong>",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [
              "gérer vos candidatures reçues chaque mois",
              "traiter efficacement les demandes d’immersion",
              "gérer les utilisateurs reliés à votre espace entreprise",
              "paramétrer vos offres pour attirer des talents",
            ],
          },
          {
            kind: "paragraph",
            content:
              "Ces outils vous simplifient la gestion et renforcent votre visibilité.",
          },
          {
            kind: "paragraph",
            content:
              "Votre engagement compte, et ensemble, nous facilitons la découverte des métiers partout en France.",
          },
        ],
        signature: defaultSignature("immersion"),

        legals:
          "* Pour les entreprises de 20 salariés et plus, les personnes en situation de handicap accueillies en immersion sont comptabilisées au titre de l'obligation d'emploi.",
      }),
    },
    TEST_EMAIL: {
      niceName: "Email de test Immersion Facilitée",
      tags: [
        "template:test_email",
        "acteur:candidat",
        "acteur:entreprise",
        "acteur:prescripteur",
        "role:admin",
        "role:adminIF",
        "role:beneficiaire",
        "role:contact",
        "role:employeurActuel",
        "role:lecteur",
        "role:preValideur",
        "role:representantEntreprise",
        "role:representantLégal",
        "role:tuteur",
        "role:utilisateurDestinataire",
        "role:utilisateurInitiateur",
        "role:valideur",
        "theme:MER",
        "theme:acquisitionEntreprise",
        "theme:authentification",
        "theme:bilan",
        "theme:convention",
        "theme:espaceEntreprise",
        "theme:espacePrescripteur",
      ],
      createEmailVariables: ({ input1, input2, url }) => ({
        subject: "[Immersion Facilitée] Un email de test",
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content: "Cet email vous a été envoyé dans le cadre d'un test.",
            marginBottom: "sm",
          },
          {
            kind: "list",
            items: [`Input1 : ${input1}`, `Input2 : ${input2}`],
            marginBottom: "lg",
          },
          { kind: "button", label: "Bouton de test", url, marginBottom: "lg" },
        ],
        signature: `A très vite sur Immersion Facilitée,
L'équipe d'Immersion Facilitée`,
      }),
    },
    VALIDATED_CONVENTION_FINAL_CONFIRMATION: {
      niceName: "Convention - Finale validée",
      tags: [
        "template:envoi convention",
        "theme:convention",
        "acteur:candidat",
        "acteur:entreprise",
        "acteur:prescripteur",
        "role:beneficiaire",
        "role:employeurActuel",
        "role:representantLégal",
        "role:representantEntreprise",
        "role:tuteur",
        "role:preValideur",
      ],
      createEmailVariables: ({
        agencyLogoUrl,
        agencyName,
        convention,
        manageConventionLink,
        recipientEmail,
        recipientPhoneNumber,
      }) => {
        const emergencyContactInfos = displayEmergencyContactInfos({
          beneficiaryRepresentative:
            convention.signatories.beneficiaryRepresentative,
          beneficiary: convention.signatories.beneficiary,
        });

        const beneficiaryFirstNameAndLastName =
          getFormattedFirstnameAndLastname({
            firstname: convention.signatories.beneficiary.firstName,
            lastname: convention.signatories.beneficiary.lastName,
          });

        const displayedBusinessName = getDisplayedBusinessName(convention);
        const isImmersion = convention.internshipKind === "immersion";
        return {
          subject:
            convention.internshipKind === "immersion"
              ? `Validation et convention de l'immersion pour observer l'activité de ${convention.immersionAppellation.appellationLabel} au sein de ${displayedBusinessName}`
              : `Mini Stage - Validation et convention du mini stage pour observer l'activité de ${convention.immersionAppellation.appellationLabel} au sein de ${displayedBusinessName}`,
          greetings: greetingsWithConventionId(convention.id),
          blocks: [
            {
              kind: "paragraph",
              content: `Bonne nouvelle ! La demande effectuée par ${beneficiaryFirstNameAndLastName} (né(e) le ${
                isStringDate(convention.signatories.beneficiary.birthdate)
                  ? toDisplayedDate({
                      date: new Date(
                        convention.signatories.beneficiary.birthdate,
                      ),
                    })
                  : "Date invalide"
              }) a été validée.`,
            },
            {
              kind: "paragraph",
              content: `<strong>Récapitulatif ${
                isImmersion ? "de l'immersion" : "du mini stage"
              } :</strong>`,
              marginBottom: "sm",
            },
            {
              kind: "list",
              items: [
                `<strong>Dates :</strong> du ${parseISO(convention.dateStart).toLocaleDateString("fr")} au ${parseISO(convention.dateEnd).toLocaleDateString("fr")}`,
                `<strong>Entreprise :</strong> ${displayedBusinessName}`,
                `<strong>Tuteur :</strong> ${getFormattedFirstnameAndLastname({
                  firstname: convention.establishmentTutor.firstName,
                  lastname: convention.establishmentTutor.lastName,
                })}`,
                `<strong>Validation :</strong> ${agencyName}${
                  convention.validators?.agencyValidator
                    ? ` (par ${getFormattedFirstnameAndLastname(
                        convention.validators.agencyValidator,
                      )})`
                    : ""
                }`,
              ],
            },
            {
              kind: "paragraph",
              content: `<strong>${isImmersion ? "L'immersion" : "Le mini stage"} peut donc démarrer aux dates convenues.</strong> Depuis la convention, vous pourrez la télécharger en PDF ou déclarer une fin anticipée si ${
                isImmersion ? "l'immersion" : "le mini stage"
              } doit être ${
                isImmersion ? "interrompue" : "interrompu"
              } avant la date prévue.`,
              marginBottom: "lg",
            },
            {
              kind: "button",
              label: isImmersion
                ? "Voir la convention d'immersion"
                : "Voir la convention du mini-stage",
              url: manageConventionLink,
              marginBottom: "lg",
            },
            ...otpAccessBlocks({
              email: recipientEmail,
              phoneNumber: recipientPhoneNumber,
            }),
            ...(emergencyContactInfos
              ? [
                  {
                    kind: "paragraph",
                    content: "<strong>Contact d'urgence :</strong>",
                    marginBottom: "sm",
                  } satisfies EmailBlock,
                  {
                    kind: "paragraph",
                    content: `Si la situation l'impose, le contact d'urgence de ${beneficiaryFirstNameAndLastName} est : ${emergencyContactInfos}.`,
                  } satisfies EmailBlock,
                ]
              : []),
          ],
          signature: defaultSignature(convention.internshipKind),

          agencyLogoUrl,
        };
      },
    },
    ACCOUNT_DELETION_WARNING: {
      niceName: "Compte - Avertissement de suppression pour inactivité",
      tags: ["template:suppressionCompte_inactivité"],
      createEmailVariables: ({ fullName, deletionDate, loginUrl }) => ({
        subject: "Suppression prochaine de votre compte Immersion Facilitée",
        greetings: `Bonjour ${fullName},`,
        blocks: [
          {
            kind: "paragraph",
            content: `Nous n'avons pas constaté de connexion à votre compte Immersion Facilitée depuis bientôt deux ans.

        Conformément à nos règles de conservation des données, votre compte et vos données personnelles vont être supprimés le <strong>${deletionDate}</strong>.

        Pour conserver votre compte, il suffit de vous connecter avant la suppression.`,
            marginBottom: "lg",
          },
          {
            kind: "button",
            label: "Se connecter à mon espace",
            url: loginUrl,
            marginBottom: "lg",
          },
          {
            kind: "paragraph",
            content:
              "Sans action de votre part, le compte sera supprimé automatiquement et l'accès ne sera plus possible.",
          },
        ],
        signature: `Bien cordialement,
        L'équipe Immersion Facilitée`,
      }),
    },
    WARN_DISCUSSION_DELIVERY_FAILED: {
      niceName:
        "Établissement - Alerte de problème d'envoi d'un échange dans une discussion",
      tags: [
        "template:envoi impossible",
        "theme:MER",
        "role:utilisateurInitiateur",
      ],
      createEmailVariables: ({ recipientsInEmailInError, errorMessage }) => ({
        subject: "Échec d'envoi d'email",
        greetings: "Bonjour,",
        blocks: [
          {
            kind: "paragraph",
            content:
              "Votre email n'a pas pu être envoyé. Nous avons rencontré l'erreur suivante :",
          },
          { kind: "paragraph", content: errorMessage },
          {
            kind: "paragraph",
            content: "Les destinataires suivants n'ont pas reçu l'email :",
            marginBottom: "sm",
          },
          { kind: "list", items: recipientsInEmailInError },
          {
            kind: "paragraph",
            content:
              "Vous pouvez essayer de renvoyer l'email en évitant les pièces jointes (ou bien en utilisant uniquement des formats pdf ou des images).",
          },
        ],
        signature: defaultSignature("immersion"),
      }),
    },
    ESTABLISHMENT_USER_RIGHT_IS_PENDING: {
      niceName:
        "Espace Entreprise - Administrateur - Demande de rattachement en attente",
      tags: [
        "template:espaceEntreprise_demandeDeRattachement",
        "theme:espaceEntreprise",
        "acteur:entreprise",
        "role:admin",
      ],
      createEmailVariables: ({
        establishmentDashboardUrl,
        adminFirstName,
        adminLastName,
        pendingUserFirstName,
        pendingUserLastName,
        pendingUserRole,
        pendingUserEmail,
      }) => {
        const adminFullName =
          adminFirstName && adminLastName
            ? ` ${getFormattedFirstnameAndLastname({ firstname: adminFirstName, lastname: adminLastName })}`
            : "";
        const pendingUserFullNameOrEmail =
          pendingUserFirstName && pendingUserLastName
            ? `<strong>${getFormattedFirstnameAndLastname({ firstname: pendingUserFirstName, lastname: pendingUserLastName })}</strong> (${pendingUserEmail})`
            : `<strong>${pendingUserEmail}</strong>`;
        return {
          subject:
            "Immersion Facilitée - Demande de rattachement en attente pour votre entreprise",
          greetings: `Bonjour${adminFullName},`,
          blocks: [
            {
              kind: "paragraph",
              content:
                "Vous avez une nouvelle demande de rattachement à votre espace entreprise Immersion Facilitée :",
              marginBottom: "sm",
            },
            {
              kind: "list",
              items: [
                `${pendingUserFullNameOrEmail} - ${titleByRole[pendingUserRole]}`,
              ],
              marginBottom: "lg",
            },
            {
              kind: "button",
              label: "Gérer les utilisateurs de mon entreprise",
              url: establishmentDashboardUrl,
              marginBottom: "lg",
            },
            {
              kind: "paragraph",
              content: `
        En acceptant cette demande, vous permettez à vos collaborateurs d’accéder aux conventions et aux candidatures de votre entreprise.
        
        <strong>Besoin d'aide ?</strong> Retrouvez notre article : <a href="https://aide.immersion-facile.beta.gouv.fr/fr/article/gestion-des-utilisateurs-et-droits-pour-une-entreprise-6w4pr9/">Comment gérer les collaborateurs de mon entreprise</a>

        `,
            },
          ],
          signature: defaultSignature("immersion"),
        };
      },
    },
  });

const otpAccessBlocks = ({
  email,
  phoneNumber,
}: {
  email: Email;
  phoneNumber: PhoneNumber | undefined;
}): EmailBlock[] => [
  {
    kind: "paragraph",
    content: `🔒 Pour sécuriser votre accès, un code de vérification vous sera envoyé à ${email}${
      phoneNumber && isValidMobilePhone(phoneNumber)
        ? ` ou au numéro ${phoneNumber}`
        : ""
    }.`,
  },
  {
    kind: "paragraph",
    content:
      "Vous êtes déjà connecté·e à Immersion Facilitée ? Vous accéderez directement à la convention, sans code.",
    marginBottom: "lg",
  },
];

const greetingsWithConventionId = (
  conventionId: ConventionId,
  actor?: string,
): string =>
  `<strong>Identifiant de la convention : ${conventionId}</strong>
        
Bonjour${actor ? ` ${actor}` : ""},`;

const greetingsWithConventionDraftId = (
  conventionDraftId: ConventionDraftId,
): string =>
  `<strong>Identifiant du brouillon : ${conventionDraftId}</strong>

Bonjour,`;

const descriptionByRole: Record<AgencyRole, string> = {
  validator:
    "<strong>Valideur</strong> (peut valider des conventions de l’agence et modifier leur statut)",
  counsellor:
    "<strong>Pré-Valideur</strong> (peut pré-valider les conventions de l’agence et modifier leur statut)",
  "agency-viewer":
    "<strong>Lecteur</strong> (peut consulter les conventions de l’agence)",
  "agency-admin":
    "<strong>Administrateur</strong> (Peut modifier les informations de l’agence, ajouter et supprimer des utilisateurs, modifier leurs rôles, consulter les conventions)",
  "to-review":
    "<strong>À valider</strong> (Souhaite être rattaché à l'organisme)",
};

const makeUserInfoCallout = (
  firstName: string,
  lastName: string,
  email: string,
  roles: AgencyRole[],
  isNotified: boolean,
  agencyName: string,
): EmailBlock => {
  const nameDisplay =
    firstName && lastName
      ? `${getFormattedFirstnameAndLastname({ firstname: firstName, lastname: lastName })} - ${email}`
      : email;

  return {
    kind: "callout",
    variant: "secondary",
    blocks: [
      { kind: "paragraph", content: `<strong>${nameDisplay}</strong>` },
      {
        kind: "list",
        items: [
          ...roles
            .filter((role) => role !== "to-review")
            .map((role) => descriptionByRole[role]),
          `${
            isNotified
              ? "Reçoit les emails de toutes les conventions de "
              : "Ne reçoit aucun email pour "
          } ${agencyName}`,
          '<a href="https://immersion-facile.beta.gouv.fr/tableau-de-bord-agence" target="_blank">Espace personnel</a>',
        ],
      },
    ],
  };
};

export const discussionExchangeForbiddenContents = (
  params: DiscussionExchangeForbiddenParams,
): Record<
  ExchangeRole,
  Record<
    DiscussionExchangeForbiddenReason,
    {
      emailBlocks: EmailBlock[];
      errorMessageFeedback: string;
    }
  >
> => ({
  establishment: {
    user_unknown_or_missing_rights_on_establishment: {
      emailBlocks: [
        {
          kind: "paragraph",
          content: `
          Vous avez tenté de répondre à un candidat depuis un email de candidature Immersion Facilitée.
          Malheureusement, <strong>votre message n’a pas pu être transmis</strong> : vous ne disposez pas des droits nécessaires pour répondre au nom de l’entreprise concernée.
          
          Pour pouvoir répondre au candidat via Immersion Facilitée, vous devez être inscrit(e) dans l’espace entreprise avec les bons droits. 
      `,
          marginBottom:
            isDiscussionExchangeForbiddenParamsWithRequestEstablishmentRegistrationUrl(
              params,
            )
              ? "lg"
              : "md",
        },
        ...(isDiscussionExchangeForbiddenParamsWithRequestEstablishmentRegistrationUrl(
          params,
        )
          ? [
              {
                kind: "button",
                label: "Demander le rattachement",
                url: params.requestEstablishmentRegistrationUrl,
                marginBottom: "lg",
              } satisfies EmailBlock,
            ]
          : []),
      ],
      errorMessageFeedback:
        "Vous n'avez pas les droits nécessaires pour répondre à cette candidature.",
    },
    discussion_completed: {
      emailBlocks: [
        {
          kind: "paragraph",
          content: `
          La candidature à laquelle vous souhaitez répondre n'est plus en cours.
          Le candidat ne recevra pas votre message.`,
        },
      ],
      errorMessageFeedback: "La candidature n'est plus en cours.",
    },
    establishment_missing: {
      emailBlocks: [
        {
          kind: "paragraph",
          content: `
          L'entreprise liée à cette candidature s’est récemment désinscrite d’Immersion Facilitée.
        Le candidat ne recevra pas votre message.

          Nous vous invitons à réinscrire votre entreprise si vous souhaitez de nouveau répondre aux candidatures.`,
        },
      ],
      errorMessageFeedback:
        "L'entreprise liée à cette candidature s'est récemment désinscrite.",
    },
    establishment_banned: {
      emailBlocks: [
        {
          kind: "paragraph",
          content: `
          Vous avez tenté de répondre à un candidat via Immersion Facilitée depuis un email de candidature Immersion Facilitée.

          Malheureusement, <strong>votre message n’a pas pu être transmis</strong> :`,
          marginBottom: "sm",
        },
        {
          kind: "list",
          items: [
            `Votre établissement ${params.establishmentName} n'a plus accès aux services d'Immersion Facilitée.`,
            "Vous ne pouvez plus échanger avec les candidats via notre plateforme.",
            "Toutes vos demandes en cours sont annulées.",
          ],
        },
        {
          kind: "paragraph",
          content: `Si vous estimez qu'il s'agit d'une erreur, vous pouvez <a href="mailto:${immersionFacileContactEmail}">contacter notre support</a>.`,
        },
      ],
      errorMessageFeedback:
        "Votre établissement est banni et n'a plus accès aux services d'Immersion Facilitée.",
    },
  },
  potentialBeneficiary: {
    user_unknown_or_missing_rights_on_establishment: {
      emailBlocks: [
        {
          kind: "paragraph",
          content: `
          Vous n'êtes pas le candidat associé à cette candidature.
        `,
        },
      ],
      errorMessageFeedback:
        "Vous n'êtes pas le candidat associé à cette candidature.",
    },
    discussion_completed: {
      emailBlocks: [
        {
          kind: "paragraph",
          content: `
          La candidature à laquelle vous souhaitez répondre n'est plus en cours.
          L'entreprise ne recevra pas votre message.

          Nous vous invitons à chercher une autre entreprise dans l’annuaire pour poursuivre votre démarche.`,
        },
      ],
      errorMessageFeedback: "La candidature n'est plus en cours.",
    },
    establishment_missing: {
      emailBlocks: [
        {
          kind: "paragraph",
          content: `
          L’entreprise que vous souhaitez contacter s’est récemment désinscrite d’Immersion Facilitée.
          Elle ne recevra pas votre message et ne propose plus d’immersion pour le moment.

          Nous vous invitons à chercher une autre entreprise dans l’annuaire pour poursuivre votre démarche`,
        },
      ],
      errorMessageFeedback:
        "L'entreprise liée à cette candidature s'est récemment désinscrite.",
    },
    establishment_banned: {
      emailBlocks: [
        {
          kind: "paragraph",
          content: `
          Vous avez tenté d'envoyer un message à l'entreprise ${params.establishmentName} concernant votre immersion.

          Malheureusement, <strong>votre message n’a pas pu être transmis</strong> :`,
          marginBottom: "sm",
        },
        {
          kind: "list",
          items: [
            `L'entreprise ${params.establishmentName} n'est plus disponible sur notre site.`,
            "Les échanges avec cet établissement sont désormais fermés.",
            "Votre candidature auprès de cette entreprise est annulée.",
          ],
        },
        {
          kind: "paragraph",
          content: `Si vous estimez qu'il s'agit d'une erreur, vous pouvez <a href="mailto:${immersionFacileContactEmail}">contacter notre support</a>.`,
        },
      ],
      errorMessageFeedback: "L'entreprise liée à cette candidature est bannie.",
    },
  },
});

const transferReplyWarning =
  "Seule la personne destinataire de cet email est autorisée à répondre via Immersion Facilitée. Merci de ne pas transférer ce message : toute réponse envoyée depuis un autre compte ne pourra pas être transmise.";

const contactRequestGreetings = ({
  contactFirstName,
  contactLastName,
}: {
  contactFirstName?: Firstname;
  contactLastName?: Lastname;
}): string => {
  const contactName = getFormattedFirstnameAndLastname({
    firstname: contactFirstName,
    lastname: contactLastName,
  });

  return contactName ? `Bonjour ${contactName},` : "Bonjour,";
};

export const renderCTAInEmailContent = ({
  url,
  label,
}: {
  url: AbsoluteUrl;
  label: string;
}) => `
    <a href="${url}" style="display: inline-flex; align-items: center; margin: 1.5rem 0; font-weight: 500; font-size: 0.875rem; line-height: 1.5rem; min-height: 2rem; padding: 0.25rem 0.75rem; background-color: #000091; color: #f5f5fe; text-decoration: none;">${label}</a>
  `;
