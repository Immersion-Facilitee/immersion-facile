import type {
  ConventionDto,
  ConventionValidatorInputNames,
  DiscussionDto,
  EmailNotification,
  EmailParamsByEmailType,
  EstablishmentExchange,
  Exchange,
  Firstname,
  Lastname,
  PotentialBeneficiaryExchange,
  TemplatedEmail,
  WithOptionalFirstNameAndLastName,
} from "shared";
import type { DomainEvent, DomainTopic } from "../domains/core/events/events";

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

export type PersistedOptionalPersonName = {
  firstname?: Firstname;
  lastname?: Lastname;
};

export type PersistedConventionValidatorInputNames = {
  agencyCounsellor?: PersistedOptionalPersonName;
  agencyValidator?: PersistedOptionalPersonName;
};

export type PersistedConventionDto = DistributiveOmit<
  ConventionDto,
  "validators" | "agencyReferent"
> & {
  validators?: PersistedConventionValidatorInputNames;
  agencyReferent?: PersistedOptionalPersonName;
};

export type ConventionDtoFromDatabase = DistributiveOmit<
  ConventionDto,
  "validators"
> & {
  validators?: PersistedConventionValidatorInputNames | null;
};

type PersistedEstablishmentExchange = Omit<
  EstablishmentExchange,
  "firstName" | "lastName"
> & {
  firstname: Firstname;
  lastname: Lastname;
};

type PersistedExchange =
  | PersistedEstablishmentExchange
  | PotentialBeneficiaryExchange;

export type PersistedDiscussionDto = DistributiveOmit<
  DiscussionDto,
  "exchanges"
> & {
  exchanges: PersistedExchange[];
};

type CounsellorNamePayload = Extract<
  DomainEvent,
  { topic: "ConventionCounsellorNameEdited" }
>["payload"];

export type PersistedCounsellorNamePayload = Omit<
  CounsellorNamePayload,
  "firstName" | "lastName"
> &
  PersistedOptionalPersonName;

const conventionInPayloadTopics = [
  "ConventionSubmittedByBeneficiary",
  "ConventionSubmittedAfterModification",
  "ConventionPartiallySigned",
  "ConventionFullySigned",
  "ConventionModifiedAndSigned",
  "ConventionAcceptedByCounsellor",
  "ConventionAcceptedByValidator",
  "ConventionTransferredToAgency",
  "ConventionWithFinalStatusEdited",
  "ConventionSignatureLinkManuallySent",
  "AssessmentReminderManuallySent",
  "AssessmentSignatureReminderManuallySent",
  "ConventionRejected",
  "ConventionCancelled",
  "ConventionDeprecated",
  "AssessmentCreated",
] as const satisfies readonly DomainTopic[];

type ConventionInPayloadTopic = (typeof conventionInPayloadTopics)[number];

const discussionInPayloadTopics = [
  "DiscussionStatusManuallyUpdated",
  "DiscussionRejectedOnEstablishmentDeleted",
] as const satisfies readonly DomainTopic[];

type DiscussionInPayloadTopic = (typeof discussionInPayloadTopics)[number];

type TranslatedTopic =
  | "ConventionCounsellorNameEdited"
  | ConventionInPayloadTopic
  | DiscussionInPayloadTopic;

type PersistedConventionEventPayload = DistributiveOmit<
  Extract<DomainEvent, { topic: ConventionInPayloadTopic }>["payload"],
  "convention"
> & { convention: PersistedConventionDto };

type PersistedDiscussionEventPayload = DistributiveOmit<
  Extract<DomainEvent, { topic: DiscussionInPayloadTopic }>["payload"],
  "discussion"
> & { discussion: PersistedDiscussionDto };

export type PersistedEventPayload =
  | PersistedCounsellorNamePayload
  | PersistedConventionEventPayload
  | PersistedDiscussionEventPayload
  | Exclude<DomainEvent, { topic: TranslatedTopic }>["payload"];

type PersistedValidatedConventionFinalConfirmationParams = Omit<
  EmailParamsByEmailType["VALIDATED_CONVENTION_FINAL_CONFIRMATION"],
  "convention"
> & {
  convention: PersistedConventionDto;
};

type PersistedTemplatedEmailForKind<K extends TemplatedEmail["kind"]> =
  K extends "VALIDATED_CONVENTION_FINAL_CONFIRMATION"
    ? Omit<Extract<TemplatedEmail, { kind: K }>, "params"> & {
        params: PersistedValidatedConventionFinalConfirmationParams;
      }
    : Extract<TemplatedEmail, { kind: K }>;

export type PersistedTemplatedEmail = {
  [K in TemplatedEmail["kind"]]: PersistedTemplatedEmailForKind<K>;
}[TemplatedEmail["kind"]];

export type PersistedEmailNotification = Omit<
  EmailNotification,
  "templatedContent"
> & {
  templatedContent: PersistedTemplatedEmail;
};

const isConventionInPayloadTopicName = (
  topic: string,
): topic is ConventionInPayloadTopic =>
  conventionInPayloadTopics.some(
    (conventionTopic) => conventionTopic === topic,
  );

const isDiscussionInPayloadTopicName = (
  topic: string,
): topic is DiscussionInPayloadTopic =>
  discussionInPayloadTopics.some(
    (discussionTopic) => discussionTopic === topic,
  );

const toPersistedOptionalPersonName = (
  name: WithOptionalFirstNameAndLastName | undefined,
): PersistedOptionalPersonName | undefined => {
  if (!name) return;
  return {
    ...(name.firstName !== undefined ? { firstname: name.firstName } : {}),
    ...(name.lastName !== undefined ? { lastname: name.lastName } : {}),
  };
};

const fromPersistedOptionalPersonName = (
  name: PersistedOptionalPersonName | null | undefined,
): WithOptionalFirstNameAndLastName | undefined => {
  if (!name) return;
  return {
    ...(name.firstname !== undefined ? { firstName: name.firstname } : {}),
    ...(name.lastname !== undefined ? { lastName: name.lastname } : {}),
  };
};

export const toPersistedValidators = (
  validators: ConventionValidatorInputNames | undefined,
): PersistedConventionValidatorInputNames | undefined => {
  if (!validators) return;
  return {
    ...(validators.agencyCounsellor
      ? {
          agencyCounsellor: toPersistedOptionalPersonName(
            validators.agencyCounsellor,
          ),
        }
      : {}),
    ...(validators.agencyValidator
      ? {
          agencyValidator: toPersistedOptionalPersonName(
            validators.agencyValidator,
          ),
        }
      : {}),
  };
};

export const fromPersistedValidators = (
  validators: PersistedConventionValidatorInputNames | null | undefined,
): ConventionValidatorInputNames | undefined => {
  if (!validators) return;
  return {
    ...(validators.agencyCounsellor
      ? {
          agencyCounsellor: fromPersistedOptionalPersonName(
            validators.agencyCounsellor,
          ),
        }
      : {}),
    ...(validators.agencyValidator
      ? {
          agencyValidator: fromPersistedOptionalPersonName(
            validators.agencyValidator,
          ),
        }
      : {}),
  };
};

export const conventionDtoFromDatabase = (
  dto: ConventionDtoFromDatabase,
): ConventionDto => {
  const validators = fromPersistedValidators(dto.validators);
  if (dto.internshipKind === "mini-stage-cci") return { ...dto, validators };
  return { ...dto, validators };
};

const toPersistedConvention = (
  convention: ConventionDto,
): PersistedConventionDto => {
  const persistedNames = {
    validators: toPersistedValidators(convention.validators),
    agencyReferent: toPersistedOptionalPersonName(convention.agencyReferent),
  };
  if (convention.internshipKind === "mini-stage-cci")
    return { ...convention, ...persistedNames };
  return { ...convention, ...persistedNames };
};

const fromPersistedConvention = (
  convention: PersistedConventionDto,
): ConventionDto => {
  const restoredNames = {
    validators: fromPersistedValidators(convention.validators),
    agencyReferent: fromPersistedOptionalPersonName(convention.agencyReferent),
  };
  if (convention.internshipKind === "mini-stage-cci")
    return { ...convention, ...restoredNames };
  return { ...convention, ...restoredNames };
};

const toPersistedExchange = (exchange: Exchange): PersistedExchange => {
  if (exchange.sender !== "establishment") return exchange;
  const { firstName, lastName, ...rest } = exchange;
  return { ...rest, firstname: firstName, lastname: lastName };
};

const fromPersistedExchange = (exchange: PersistedExchange): Exchange => {
  if (exchange.sender !== "establishment") return exchange;
  const { firstname, lastname, ...rest } = exchange;
  return { ...rest, firstName: firstname, lastName: lastname };
};

const toPersistedDiscussion = (
  discussion: DiscussionDto,
): PersistedDiscussionDto => ({
  ...discussion,
  exchanges: discussion.exchanges.map(toPersistedExchange),
});

const fromPersistedDiscussion = (
  discussion: PersistedDiscussionDto,
): DiscussionDto => ({
  ...discussion,
  exchanges: discussion.exchanges.map(fromPersistedExchange),
});

const toPersistedCounsellorNamePayload = (
  payload: CounsellorNamePayload,
): PersistedCounsellorNamePayload => {
  const { firstName, lastName, ...rest } = payload;
  return {
    ...rest,
    ...(firstName !== undefined ? { firstname: firstName } : {}),
    ...(lastName !== undefined ? { lastname: lastName } : {}),
  };
};

const fromPersistedCounsellorNamePayload = (
  payload: PersistedCounsellorNamePayload,
): CounsellorNamePayload => {
  const { firstname, lastname, ...rest } = payload;
  return {
    ...rest,
    ...(firstname !== undefined ? { firstName: firstname } : {}),
    ...(lastname !== undefined ? { lastName: lastname } : {}),
  };
};

const withPersistedConvention = <T extends { convention: ConventionDto }>(
  payload: T,
) => ({
  ...payload,
  convention: toPersistedConvention(payload.convention),
});

const withRestoredConvention = <
  T extends { convention: PersistedConventionDto },
>(
  payload: T,
) => ({
  ...payload,
  convention: fromPersistedConvention(payload.convention),
});

const withPersistedDiscussion = <T extends { discussion: DiscussionDto }>(
  payload: T,
) => ({
  ...payload,
  discussion: toPersistedDiscussion(payload.discussion),
});

const withRestoredDiscussion = <
  T extends { discussion: PersistedDiscussionDto },
>(
  payload: T,
) => ({
  ...payload,
  discussion: fromPersistedDiscussion(payload.discussion),
});

const isPersistedCounsellorNamePayload = (
  topic: string,
  payload: PersistedEventPayload,
): payload is PersistedCounsellorNamePayload =>
  topic === "ConventionCounsellorNameEdited";

const isPersistedConventionEventPayload = (
  topic: string,
  payload: PersistedEventPayload,
): payload is PersistedConventionEventPayload =>
  isConventionInPayloadTopicName(topic);

const isPersistedDiscussionEventPayload = (
  topic: string,
  payload: PersistedEventPayload,
): payload is PersistedDiscussionEventPayload =>
  isDiscussionInPayloadTopicName(topic);

export const toPersistedEventPayload = (
  event: DomainEvent,
): PersistedEventPayload => {
  switch (event.topic) {
    case "ConventionCounsellorNameEdited":
      return toPersistedCounsellorNamePayload(event.payload);
    case "ConventionSubmittedByBeneficiary":
    case "ConventionSubmittedAfterModification":
    case "ConventionPartiallySigned":
    case "ConventionFullySigned":
    case "ConventionModifiedAndSigned":
    case "ConventionAcceptedByCounsellor":
    case "ConventionAcceptedByValidator":
    case "ConventionTransferredToAgency":
    case "ConventionWithFinalStatusEdited":
    case "ConventionSignatureLinkManuallySent":
    case "AssessmentReminderManuallySent":
    case "AssessmentSignatureReminderManuallySent":
    case "ConventionRejected":
    case "ConventionCancelled":
    case "ConventionDeprecated":
    case "AssessmentCreated":
      return withPersistedConvention(event.payload);
    case "DiscussionStatusManuallyUpdated":
    case "DiscussionRejectedOnEstablishmentDeleted":
      return withPersistedDiscussion(event.payload);
    default:
      return event.payload;
  }
};

export const fromPersistedEventPayload = (
  topic: string,
  payload: PersistedEventPayload,
): DomainEvent["payload"] => {
  if (isPersistedCounsellorNamePayload(topic, payload))
    return fromPersistedCounsellorNamePayload(payload);
  if (isPersistedConventionEventPayload(topic, payload))
    return withRestoredConvention(payload);
  if (isPersistedDiscussionEventPayload(topic, payload))
    return withRestoredDiscussion(payload);
  return payload;
};

export const toPersistedEmailParams = (
  templatedContent: TemplatedEmail,
): PersistedTemplatedEmail["params"] => {
  if (templatedContent.kind !== "VALIDATED_CONVENTION_FINAL_CONFIRMATION")
    return templatedContent.params;
  return {
    ...templatedContent.params,
    convention: toPersistedConvention(templatedContent.params.convention),
  };
};

export const fromPersistedEmailNotification = (
  notification: PersistedEmailNotification,
): EmailNotification => {
  const { templatedContent } = notification;
  if (templatedContent.kind !== "VALIDATED_CONVENTION_FINAL_CONFIRMATION")
    return { ...notification, templatedContent };
  return {
    ...notification,
    templatedContent: {
      ...templatedContent,
      params: {
        ...templatedContent.params,
        convention: fromPersistedConvention(templatedContent.params.convention),
      },
    },
  };
};
