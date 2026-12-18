import { addDays } from "date-fns";
import {
  ConnectedUserBuilder,
  currentJwtVersions,
  DiscussionBuilder,
  defaultCountryCode,
  displayRouteName,
  type EstablishmentRoutes,
  type Exchange,
  errors,
  establishmentRoutes,
  expectArraysToMatch,
  expectHttpResponseToEqual,
  expectToEqual,
  FormEstablishmentDtoBuilder,
  updatedAddress1,
} from "shared";
import type { HttpClient } from "shared-routes";
import { createSupertestSharedClient } from "shared-routes/supertest";
import type supertest from "supertest";
import type { BasicEventCrawler } from "../../../../domains/core/events/adapters/EventCrawlerImplementations";
import type { GenerateConnectedUserJwt } from "../../../../domains/core/jwt";
import { TEST_OPEN_ESTABLISHMENT_1 } from "../../../../domains/core/sirene/adapters/InMemorySiretGateway";
import type { InMemoryUnitOfWork } from "../../../../domains/core/unit-of-work/adapters/createInMemoryUow";
import { EstablishmentAggregateBuilder } from "../../../../domains/establishment/helpers/EstablishmentBuilders";
import { AppConfigBuilder } from "../../../../utils/AppConfigBuilder";
import {
  buildTestApp,
  type InMemoryGateways,
} from "../../../../utils/buildTestApp";

describe("discussion e2e", () => {
  let httpClient: HttpClient<EstablishmentRoutes>;
  let gateways: InMemoryGateways;
  let inMemoryUow: InMemoryUnitOfWork;
  let generateConnectedUserJwt: GenerateConnectedUserJwt;
  let eventCrawler: BasicEventCrawler;

  const formEstablishment = FormEstablishmentDtoBuilder.valid()
    .withSiret(TEST_OPEN_ESTABLISHMENT_1.siret)
    .build();

  const establishmentAdminUserBuilder = new ConnectedUserBuilder()
    .withId("admin")
    .withEmail("admin@establishment.mail");
  const potentialBeneficiaryUserBuilder = new ConnectedUserBuilder()
    .withId("potential-beneficiary")
    .withEmail("ali-baba@gmail.com");

  const establishmentAdminUser = establishmentAdminUserBuilder.buildUser();
  const establishmentAdminConnectedUser = establishmentAdminUserBuilder.build();
  const potentialBeneficiaryUser = potentialBeneficiaryUserBuilder.buildUser();
  const potentialBeneficiaryConnectedUser =
    potentialBeneficiaryUserBuilder.build();

  const existingEstablishment = new EstablishmentAggregateBuilder()
    .withEstablishmentSiret(formEstablishment.siret)
    .withEstablishmentWelcomeAddress(updatedAddress1.addressAndPosition)
    .withUserRights([
      {
        role: "establishment-admin",
        status: "ACCEPTED",
        job: "Boss",
        phone: "+33688774455",
        userId: establishmentAdminUser.id,
        shouldReceiveDiscussionNotifications: true,
        isMainContactByPhone: false,
      },
    ])
    .build();

  const userWithoutEstablishmentNorPotentialBeneficiaryRights =
    new ConnectedUserBuilder()
      .withId("user-without-establishment-nor-potential-beneficiary-rights")
      .withEmail(
        "user-without-establishment-nor-potential-beneficiary-rights@mail.com",
      )
      .buildUser();

  beforeEach(async () => {
    let request: supertest.SuperTest<supertest.Test>;
    ({
      request,
      gateways,
      inMemoryUow,
      generateConnectedUserJwt,
      eventCrawler,
    } = await buildTestApp(new AppConfigBuilder().build()));
    httpClient = createSupertestSharedClient(establishmentRoutes, request);

    inMemoryUow.establishmentAggregateRepository.establishmentAggregates = [
      existingEstablishment,
    ];

    gateways.addressApi.setNextLookupStreetAndAddresses([
      [
        {
          address: {
            ...updatedAddress1.addressAndPosition.address,
            countryCode: defaultCountryCode,
          },
          position: updatedAddress1.addressAndPosition.position,
          formattedAddress: "Fake address",
        },
      ],
    ]);
    gateways.timeGateway.defaultDate = new Date();

    inMemoryUow.userRepository.users = [
      establishmentAdminUser,
      potentialBeneficiaryUser,
      userWithoutEstablishmentNorPotentialBeneficiaryRights,
    ];
  });

  describe(`${displayRouteName(
    establishmentRoutes.getDiscussionById,
  )} returns the discussion`, () => {
    it("401 - returns 401 if user is not authenticated", async () => {
      expectHttpResponseToEqual(
        await httpClient.getDiscussionById({
          headers: { authorization: "" },
          urlParams: { discussionId: "unrelevant-discussion-id" },
        }),
        {
          status: 401,
          body: { message: "Veuillez vous authentifier", status: 401 },
        },
      );
    });
    it("403 - returns 403 if user is not authorized to access the discussion", async () => {
      const discussion = new DiscussionBuilder()
        .withSiret(existingEstablishment.establishment.siret)
        .withPotentialBeneficiaryEmail("someone-else@mail.com")
        .build();

      inMemoryUow.discussionRepository.discussions = [discussion];

      expectHttpResponseToEqual(
        await httpClient.getDiscussionById({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: userWithoutEstablishmentNorPotentialBeneficiaryRights.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: discussion.id },
        }),
        {
          status: 403,
          body: {
            message: errors.discussion.accessForbidden({
              userId: userWithoutEstablishmentNorPotentialBeneficiaryRights.id,
              discussionId: discussion.id,
            }).message,
            status: 403,
          },
        },
      );
    });
    it("404 - returns 404 if discussion is not found", async () => {
      const nonExistentDiscussionId = "11111111-1111-4111-8111-111111111111";

      expectHttpResponseToEqual(
        await httpClient.getDiscussionById({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: establishmentAdminConnectedUser.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: nonExistentDiscussionId },
        }),
        {
          status: 404,
          body: {
            message: errors.discussion.notFound({
              discussionId: nonExistentDiscussionId,
            }).message,
            status: 404,
          },
        },
      );
    });
    it("200 - returns the discussion for a user with only potentialBeneficiary rights", async () => {
      const discussion = new DiscussionBuilder()
        .withSiret(existingEstablishment.establishment.siret)
        .withPotentialBeneficiaryEmail(potentialBeneficiaryConnectedUser.email)
        .build();

      inMemoryUow.discussionRepository.discussions = [discussion];

      expectHttpResponseToEqual(
        await httpClient.getDiscussionById({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: potentialBeneficiaryConnectedUser.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: discussion.id },
        }),
        {
          status: 200,
          body: new DiscussionBuilder(discussion).buildRead(),
        },
      );
    });

    it("200 - returns the discussion for a user with only establishment rights", async () => {
      const discussion = new DiscussionBuilder()
        .withSiret(existingEstablishment.establishment.siret)
        .withPotentialBeneficiaryEmail("someone-else@mail.com")
        .build();

      inMemoryUow.discussionRepository.discussions = [discussion];

      expectHttpResponseToEqual(
        await httpClient.getDiscussionById({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: establishmentAdminConnectedUser.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: discussion.id },
        }),
        {
          status: 200,
          body: new DiscussionBuilder(discussion).buildRead(),
        },
      );
    });
  });

  describe(`${displayRouteName(
    establishmentRoutes.getDiscussionEstablishmentContactInfo,
  )} returns the additional establishment information`, () => {
    it("401 - returns 401 if user is not authenticated", async () => {
      expectHttpResponseToEqual(
        await httpClient.getDiscussionEstablishmentContactInfo({
          headers: { authorization: "" },
          urlParams: { discussionId: "unrelevant-discussion-id" },
        }),
        {
          status: 401,
          body: { message: "Veuillez vous authentifier", status: 401 },
        },
      );
    });
    it("403 - returns 403 if user is not authorized to access the discussion", async () => {
      const discussion = new DiscussionBuilder()
        .withSiret(existingEstablishment.establishment.siret)
        .withPotentialBeneficiaryEmail("someone-else@mail.com")
        .build();

      inMemoryUow.discussionRepository.discussions = [discussion];

      expectHttpResponseToEqual(
        await httpClient.getDiscussionEstablishmentContactInfo({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: userWithoutEstablishmentNorPotentialBeneficiaryRights.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: discussion.id },
        }),
        {
          status: 403,
          body: {
            message: errors.discussion.accessForbidden({
              userId: userWithoutEstablishmentNorPotentialBeneficiaryRights.id,
              discussionId: discussion.id,
            }).message,
            status: 403,
          },
        },
      );
    });
    it("404 - returns 404 if discussion is not found", async () => {
      const nonExistentDiscussionId = "11111111-1111-4111-8111-111111111111";

      expectHttpResponseToEqual(
        await httpClient.getDiscussionEstablishmentContactInfo({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: establishmentAdminConnectedUser.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: nonExistentDiscussionId },
        }),
        {
          status: 404,
          body: {
            message: errors.discussion.notFound({
              discussionId: nonExistentDiscussionId,
            }).message,
            status: 404,
          },
        },
      );
    });
    it("200 - returns the additional establishment information for a user with only potentialBeneficiary rights", async () => {
      const discussion = new DiscussionBuilder()
        .withSiret(existingEstablishment.establishment.siret)
        .withPotentialBeneficiaryEmail(potentialBeneficiaryConnectedUser.email)
        .build();

      inMemoryUow.discussionRepository.discussions = [discussion];

      expectHttpResponseToEqual(
        await httpClient.getDiscussionEstablishmentContactInfo({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: potentialBeneficiaryConnectedUser.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: discussion.id },
        }),
        {
          status: 200,
          body: {
            siret: existingEstablishment.establishment.siret,
            potentialBeneficiaryWelcomeAddress:
              updatedAddress1.addressAndPosition,
            mainContact: {
              firstName: establishmentAdminConnectedUser.firstName,
              lastName: establishmentAdminConnectedUser.lastName,
              phone: "+33688774455",
            },
            isEstablishmentReachableByPhoneAfter15Days: false,
          },
        },
      );
    });

    it("200 - returns the additional establishment information for a user with only establishment rights", async () => {
      const discussion = new DiscussionBuilder()
        .withSiret(existingEstablishment.establishment.siret)
        .withPotentialBeneficiaryEmail("someone-else@mail.com")
        .build();

      inMemoryUow.discussionRepository.discussions = [discussion];

      expectHttpResponseToEqual(
        await httpClient.getDiscussionEstablishmentContactInfo({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: establishmentAdminConnectedUser.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: discussion.id },
        }),
        {
          status: 200,
          body: {
            siret: existingEstablishment.establishment.siret,
            potentialBeneficiaryWelcomeAddress:
              updatedAddress1.addressAndPosition,
            mainContact: {
              firstName: establishmentAdminConnectedUser.firstName,
              lastName: establishmentAdminConnectedUser.lastName,
              phone: "+33688774455",
            },
            isEstablishmentReachableByPhoneAfter15Days: false,
          },
        },
      );
    });
  });

  describe("update discussion status", () => {
    describe(`${displayRouteName(
      establishmentRoutes.updateDiscussionStatus,
    )}`, () => {
      it("400 - throws if discussion is already rejected", async () => {
        const discussion = new DiscussionBuilder()
          .withSiret(existingEstablishment.establishment.siret)
          .withStatus({
            status: "REJECTED",
            rejectionKind: "UNABLE_TO_HELP",
          })
          .build();

        inMemoryUow.discussionRepository.discussions = [discussion];

        expectHttpResponseToEqual(
          await httpClient.updateDiscussionStatus({
            headers: {
              authorization: generateConnectedUserJwt({
                userId: establishmentAdminConnectedUser.id,
                version: currentJwtVersions.connectedUser,
              }),
            },
            urlParams: {
              discussionId: discussion.id,
            },
            body: {
              status: "REJECTED",
              rejectionKind: "OTHER",
              rejectionReason: "No reason",
            },
          }),
          {
            status: 400,
            body: {
              message: errors.discussion.alreadyRejected({
                discussionId: discussion.id,
              }).message,
              status: 400,
            },
          },
        );
      });
      it("401 - throws if user is not known", async () => {
        const discussion = new DiscussionBuilder()
          .withSiret(existingEstablishment.establishment.siret)
          .build();

        inMemoryUow.discussionRepository.discussions = [discussion];

        const response = await httpClient.updateDiscussionStatus({
          headers: { authorization: "" },
          urlParams: {
            discussionId: discussion.id,
          },
          body: {
            status: "REJECTED",
            rejectionKind: "OTHER",
            rejectionReason: "No reason",
          },
        });

        expectHttpResponseToEqual(response, {
          status: 401,
          body: {
            message: "Veuillez vous authentifier",
            status: 401,
          },
        });
      });
      it("403 - throws if user is not bound to discussion", async () => {
        const discussion = new DiscussionBuilder()
          .withSiret(existingEstablishment.establishment.siret)
          .build();

        inMemoryUow.discussionRepository.discussions = [discussion];
        inMemoryUow.establishmentAggregateRepository.establishmentAggregates = [
          new EstablishmentAggregateBuilder()
            .withEstablishmentSiret(discussion.siret)
            .withUserRights([
              {
                role: "establishment-admin",
                status: "ACCEPTED",
                userId: "other",
                job: "",
                phone: "",
                shouldReceiveDiscussionNotifications: true,
                isMainContactByPhone: false,
              },
            ])
            .build(),
        ];

        const response = await httpClient.updateDiscussionStatus({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: establishmentAdminConnectedUser.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: {
            discussionId: discussion.id,
          },
          body: {
            status: "REJECTED",
            rejectionKind: "OTHER",
            rejectionReason: "No reason",
          },
        });
        expectHttpResponseToEqual(response, {
          status: 403,
          body: {
            message: errors.discussion.rejectForbidden({
              discussionId: discussion.id,
              userId: establishmentAdminConnectedUser.id,
            }).message,
            status: 403,
          },
        });
      });
      it("200 - rejects discussion", async () => {
        const discussion = new DiscussionBuilder()
          .withSiret(existingEstablishment.establishment.siret)
          .build();

        inMemoryUow.discussionRepository.discussions = [discussion];

        gateways.timeGateway.defaultDate = addDays(
          new Date(discussion.createdAt),
          2,
        );

        expectHttpResponseToEqual(
          await httpClient.updateDiscussionStatus({
            headers: {
              authorization: generateConnectedUserJwt({
                userId: establishmentAdminConnectedUser.id,
                version: currentJwtVersions.connectedUser,
              }),
            },
            urlParams: {
              discussionId: discussion.id,
            },
            body: {
              status: "REJECTED",
              rejectionKind: "OTHER",
              rejectionReason: "No reason",
            },
          }),
          {
            status: 200,
            body: "",
          },
        );

        const emailSubject =
          "L’entreprise My default business name ne souhaite pas donner suite à votre candidature à l’immersion";

        expectArraysToMatch(inMemoryUow.outboxRepository.events, [
          {
            topic: "DiscussionStatusManuallyUpdated",
            payload: {
              discussion: {
                ...discussion,
                status: "REJECTED",
                rejectionKind: "OTHER",
                rejectionReason: "No reason",
                updatedAt: gateways.timeGateway.now().toISOString(),
                exchanges: [
                  ...discussion.exchanges,
                  {
                    subject: emailSubject,
                    message: expect.any(String),
                    sender: "establishment",
                    firstName: establishmentAdminConnectedUser.firstName,
                    lastName: establishmentAdminConnectedUser.lastName,
                    email: establishmentAdminConnectedUser.email,
                    sentAt: gateways.timeGateway.now().toISOString(),
                    attachments: [],
                  },
                ],
              },
              triggeredBy: {
                kind: "connected-user",
                userId: establishmentAdminConnectedUser.id,
              },
            },
          },
        ]);

        await eventCrawler.processNewEvents();

        expectArraysToMatch(inMemoryUow.notificationRepository.notifications, [
          {
            kind: "email",
            templatedContent: {
              kind: "DISCUSSION_EXCHANGE",
              params: {
                htmlContent: expect.any(String),
                subject: emailSubject,
              },
              recipients: [discussion.potentialBeneficiary.email],
              attachments: [],
            },
            followedIds: {
              userId: establishmentAdminConnectedUser.id,
              establishmentSiret: discussion.siret,
            },
          },
        ]);
      });
    });
  });

  describe(`${displayRouteName(
    establishmentRoutes.closeDiscussionByCandidate,
  )}`, () => {
    it("401 - throws if user is not authenticated", async () => {
      expectHttpResponseToEqual(
        await httpClient.closeDiscussionByCandidate({
          headers: { authorization: "" },
          urlParams: { discussionId: "unrelevant-discussion-id" },
        }),
        {
          status: 401,
          body: { message: "Veuillez vous authentifier", status: 401 },
        },
      );
    });

    it("403 - throws if user is not the candidate of the discussion", async () => {
      const discussion = new DiscussionBuilder()
        .withSiret(existingEstablishment.establishment.siret)
        .withPotentialBeneficiaryEmail(potentialBeneficiaryConnectedUser.email)
        .withStatus({ status: "PENDING" })
        .build();

      inMemoryUow.discussionRepository.discussions = [discussion];

      expectHttpResponseToEqual(
        await httpClient.closeDiscussionByCandidate({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: establishmentAdminConnectedUser.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: discussion.id },
        }),
        {
          status: 403,
          body: {
            message: errors.discussion.closeForbidden({
              discussionId: discussion.id,
              userId: establishmentAdminConnectedUser.id,
            }).message,
            status: 403,
          },
        },
      );
    });

    it("400 - throws if discussion is not pending", async () => {
      const discussion = new DiscussionBuilder()
        .withSiret(existingEstablishment.establishment.siret)
        .withPotentialBeneficiaryEmail(potentialBeneficiaryConnectedUser.email)
        .withStatus({ status: "ACCEPTED", candidateWarnedMethod: null })
        .build();

      inMemoryUow.discussionRepository.discussions = [discussion];

      expectHttpResponseToEqual(
        await httpClient.closeDiscussionByCandidate({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: potentialBeneficiaryConnectedUser.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: discussion.id },
        }),
        {
          status: 400,
          body: {
            message: errors.discussion.badStatus({
              discussionId: discussion.id,
              expectedStatus: "PENDING",
            }).message,
            status: 400,
          },
        },
      );
    });

    it("200 - closes the discussion without notifying the establishment", async () => {
      const discussion = new DiscussionBuilder()
        .withSiret(existingEstablishment.establishment.siret)
        .withPotentialBeneficiaryEmail(potentialBeneficiaryConnectedUser.email)
        .withStatus({ status: "PENDING" })
        .build();

      inMemoryUow.discussionRepository.discussions = [discussion];

      expectHttpResponseToEqual(
        await httpClient.closeDiscussionByCandidate({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: potentialBeneficiaryConnectedUser.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: discussion.id },
        }),
        {
          status: 200,
          body: "",
        },
      );

      expectToEqual(inMemoryUow.discussionRepository.discussions, [
        {
          ...discussion,
          status: "REJECTED",
          rejectionKind: "CLOSED_BY_CANDIDATE",
          updatedAt: gateways.timeGateway.now().toISOString(),
        },
      ]);

      await eventCrawler.processNewEvents();

      expectToEqual(inMemoryUow.notificationRepository.notifications, []);
    });
  });

  describe(`${displayRouteName(establishmentRoutes.replyToDiscussion)}`, () => {
    const user = new ConnectedUserBuilder().buildUser();
    const establishment = new EstablishmentAggregateBuilder()
      .withUserRights([
        {
          role: "establishment-admin",
          status: "ACCEPTED",
          job: "osef",
          phone: "osef",
          userId: user.id,
          shouldReceiveDiscussionNotifications: true,
          isMainContactByPhone: false,
        },
      ])
      .build();

    beforeEach(() => {
      inMemoryUow.userRepository.users = [user];
      inMemoryUow.establishmentAggregateRepository.establishmentAggregates = [
        establishment,
      ];
    });

    it("200 - saves the exchange to a discussion", async () => {
      const discussion = new DiscussionBuilder()
        .withSiret(establishment.establishment.siret)
        .build();

      inMemoryUow.discussionRepository.discussions = [discussion];

      const expectedExchange: Exchange = {
        subject:
          "Réponse de My default business name à votre demande d'immersion",
        message: "My fake message",
        sentAt: gateways.timeGateway.now().toISOString(),
        sender: "establishment",
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        attachments: [],
      };

      expectHttpResponseToEqual(
        await httpClient.replyToDiscussion({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: user.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: discussion.id },
          body: {
            message: expectedExchange.message,
            recipientRole: "potentialBeneficiary",
          },
        }),
        {
          status: 200,
          body: expectedExchange,
        },
      );

      expectArraysToMatch(inMemoryUow.discussionRepository.discussions, [
        new DiscussionBuilder(discussion)
          .withExchanges([...discussion.exchanges, expectedExchange])
          .withUpdatedAt(gateways.timeGateway.now())
          .build(),
      ]);
    });

    it("202 - not save the exchange to a discussion - bad discusssion status", async () => {
      const discussion = new DiscussionBuilder()
        .withSiret(establishment.establishment.siret)
        .withStatus({ status: "REJECTED", rejectionKind: "NO_TIME" })
        .build();

      inMemoryUow.discussionRepository.discussions = [discussion];

      expectHttpResponseToEqual(
        await httpClient.replyToDiscussion({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: user.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: discussion.id },
          body: {
            message: "My fake message",
            recipientRole: "potentialBeneficiary",
          },
        }),
        {
          status: 202,
          body: {
            establishmentName: discussion.businessName,
            reason: "discussion_completed",
            sender: "establishment",
          },
        },
      );

      expectToEqual(inMemoryUow.discussionRepository.discussions, [discussion]);
    });

    it("202 - returns sender based on recipientRole", async () => {
      const discussion = new DiscussionBuilder()
        .withSiret(establishment.establishment.siret)
        .withStatus({ status: "REJECTED", rejectionKind: "NO_TIME" })
        .build();

      inMemoryUow.discussionRepository.discussions = [discussion];

      expectHttpResponseToEqual(
        await httpClient.replyToDiscussion({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: user.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: discussion.id },
          body: {
            message: "My fake message",
            recipientRole: "establishment",
          },
        }),
        {
          status: 202,
          body: {
            reason: "discussion_completed",
            sender: "potentialBeneficiary",
            establishmentName: discussion.businessName,
          },
        },
      );
    });

    it("200 - saves the exchange from a potential beneficiary connected user based on email", async () => {
      const potentialBeneficiaryUser = new ConnectedUserBuilder()
        .withId("beneficiary-user")
        .withEmail("potential.beneficiary@mail.com")
        .buildUser();
      const discussion = new DiscussionBuilder()
        .withSiret(establishment.establishment.siret)
        .withPotentialBeneficiaryEmail(potentialBeneficiaryUser.email)
        .build();

      inMemoryUow.userRepository.users = [user, potentialBeneficiaryUser];
      inMemoryUow.discussionRepository.discussions = [discussion];

      const expectedExchange: Exchange = {
        subject: "Réponse de BABA ALI à votre message",
        message: "Message from potential beneficiary",
        sentAt: gateways.timeGateway.now().toISOString(),
        sender: "potentialBeneficiary",
        attachments: [],
      };

      expectHttpResponseToEqual(
        await httpClient.replyToDiscussion({
          headers: {
            authorization: generateConnectedUserJwt({
              userId: potentialBeneficiaryUser.id,
              version: currentJwtVersions.connectedUser,
            }),
          },
          urlParams: { discussionId: discussion.id },
          body: {
            message: expectedExchange.message,
            recipientRole: "establishment",
          },
        }),
        {
          status: 200,
          body: expectedExchange,
        },
      );

      expectArraysToMatch(inMemoryUow.discussionRepository.discussions, [
        new DiscussionBuilder(discussion)
          .withExchanges([...discussion.exchanges, expectedExchange])
          .withUpdatedAt(gateways.timeGateway.now())
          .build(),
      ]);
    });
  });
});
