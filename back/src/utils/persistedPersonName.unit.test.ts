import {
  ConventionDtoBuilder,
  DiscussionBuilder,
  type EmailNotification,
  type Exchange,
  expectToEqual,
  type TemplatedEmail,
} from "shared";
import type { DomainEvent } from "../domains/core/events/events";
import {
  conventionDtoFromDatabase,
  fromPersistedEmailNotification,
  fromPersistedEventPayload,
  type PersistedEmailNotification,
  toPersistedEmailParams,
  toPersistedEventPayload,
  toPersistedValidators,
} from "./persistedPersonName";

const eventBase = {
  id: "event-id",
  occurredAt: "2026-01-01T00:00:00.000Z",
  publications: [],
  wasQuarantined: false,
  status: "never-published",
  priority: 1,
} as const satisfies Omit<DomainEvent, "topic" | "payload">;

const convention = new ConventionDtoBuilder()
  .withCounsellor({ firstName: "Billy", lastName: "Idol" })
  .withValidator({ firstName: "John", lastName: "Doe" })
  .withAgencyReferent({
    firstName: "Fredy",
    lastName: "L'ACCOMPAGNATEUR",
  })
  .build();

const establishmentExchange = {
  sender: "establishment",
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.com",
  subject: "Réponse",
  message: "Bonjour",
  sentAt: "2026-01-01T00:00:00.000Z",
  attachments: [],
} satisfies Exchange;

const discussion = new DiscussionBuilder()
  .withExchanges([
    establishmentExchange,
    {
      sender: "potentialBeneficiary",
      subject: "Demande",
      message: "Bonjour",
      sentAt: "2026-01-01T00:00:00.000Z",
      attachments: [],
    },
  ])
  .build();

describe("persisted person names", () => {
  it("stores convention validators with lowercase keys", () => {
    const validators = {
      agencyCounsellor: { firstName: "Billy", lastName: "Idol" },
      agencyValidator: { firstName: "John", lastName: "Doe" },
    };

    const persisted = toPersistedValidators(validators);

    expect(persisted).toEqual({
      agencyCounsellor: { firstname: "Billy", lastname: "Idol" },
      agencyValidator: { firstname: "John", lastname: "Doe" },
    });
    expect(
      conventionDtoFromDatabase({
        ...convention,
        validators: persisted,
      }).validators,
    ).toEqual(validators);
  });

  it("stores name-only fields of a convention payload and keeps signatories", () => {
    const event: DomainEvent = {
      ...eventBase,
      topic: "ConventionFullySigned",
      payload: { convention, triggeredBy: null },
    };

    const persisted = toPersistedEventPayload(event);

    expect(persisted).toEqual({
      convention: {
        ...convention,
        agencyReferent: {
          firstname: "Fredy",
          lastname: "L'ACCOMPAGNATEUR",
        },
        validators: {
          agencyCounsellor: { firstname: "Billy", lastname: "Idol" },
          agencyValidator: { firstname: "John", lastname: "Doe" },
        },
      },
      triggeredBy: null,
    });
    expect(persisted).toMatchObject({
      convention: {
        signatories: {
          beneficiary: {
            firstName: convention.signatories.beneficiary.firstName,
            lastName: convention.signatories.beneficiary.lastName,
          },
        },
      },
    });
    expect(fromPersistedEventPayload(event.topic, persisted)).toEqual(
      event.payload,
    );
  });

  it("stores establishment exchange names of a discussion payload", () => {
    const event: DomainEvent = {
      ...eventBase,
      topic: "DiscussionRejectedOnEstablishmentDeleted",
      payload: { discussion, triggeredBy: null },
    };

    const persisted = toPersistedEventPayload(event);

    if (!("discussion" in persisted))
      throw new Error("discussion payload was not persisted");
    expect(persisted.discussion.potentialBeneficiary).toMatchObject({
      firstName: "ali",
      lastName: "baba",
    });
    expect(persisted.discussion.exchanges[0]).toEqual({
      sender: "establishment",
      firstname: "Ada",
      lastname: "Lovelace",
      email: "ada@example.com",
      subject: "Réponse",
      message: "Bonjour",
      sentAt: "2026-01-01T00:00:00.000Z",
      attachments: [],
    });
    expect(fromPersistedEventPayload(event.topic, persisted)).toEqual(
      event.payload,
    );
  });

  it("stores a counsellor name event with lowercase keys", () => {
    const event: DomainEvent = {
      ...eventBase,
      topic: "ConventionCounsellorNameEdited",
      payload: {
        conventionId: convention.id,
        firstName: "Ali",
        lastName: "Baba",
        triggeredBy: { kind: "connected-user", userId: "user-id" },
      },
    };

    const persisted = toPersistedEventPayload(event);

    expect(persisted).toEqual({
      conventionId: convention.id,
      firstname: "Ali",
      lastname: "Baba",
      triggeredBy: { kind: "connected-user", userId: "user-id" },
    });
    expect(fromPersistedEventPayload(event.topic, persisted)).toEqual(
      event.payload,
    );
  });

  it("leaves event payloads without those shapes unchanged", () => {
    const event: DomainEvent = {
      ...eventBase,
      topic: "AgencyActivated",
      payload: { agencyId: "agency-id", triggeredBy: null },
    };

    expect(toPersistedEventPayload(event)).toEqual(event.payload);
    expect(fromPersistedEventPayload(event.topic, event.payload)).toEqual(
      event.payload,
    );
  });

  it("stores the convention embedded in the final confirmation email", () => {
    const templatedContent = {
      kind: "VALIDATED_CONVENTION_FINAL_CONFIRMATION",
      params: {
        convention,
        agencyName: "Agence",
        agencyLogoUrl: undefined,
        manageConventionLink: "https://immersion.example/manage",
        recipientEmail: "recipient@example.com",
        recipientPhoneNumber: undefined,
      },
    } satisfies TemplatedEmail;

    const persistedNotification = {
      id: "notification-id",
      kind: "email",
      createdAt: "2026-01-01T00:00:00.000Z",
      followedIds: {},
      templatedContent: {
        kind: "VALIDATED_CONVENTION_FINAL_CONFIRMATION",
        params: {
          ...templatedContent.params,
          convention: {
            ...convention,
            agencyReferent: {
              firstname: "Fredy",
              lastname: "L'ACCOMPAGNATEUR",
            },
            validators: {
              agencyCounsellor: { firstname: "Billy", lastname: "Idol" },
              agencyValidator: { firstname: "John", lastname: "Doe" },
            },
          },
        },
      },
    } satisfies PersistedEmailNotification;

    expect(toPersistedEmailParams(templatedContent)).toEqual(
      persistedNotification.templatedContent.params,
    );
    expectToEqual(fromPersistedEmailNotification(persistedNotification), {
      ...persistedNotification,
      templatedContent,
    } satisfies EmailNotification);
  });

  it("keeps firstName on email params that are not a convention snapshot", () => {
    const templatedContent = {
      kind: "AGENCY_ADMIN_NEW_USERS_TO_REVIEW_NOTIFICATION",
      params: {
        firstName: "Ada",
        lastName: "Lovelace",
        immersionBaseUrl: "https://immersion.example",
        agencies: [{ agencyName: "Agence", numberOfUsersToReview: 1 }],
      },
    } satisfies TemplatedEmail;

    expect(toPersistedEmailParams(templatedContent)).toEqual(
      templatedContent.params,
    );
  });
});
