import { addDays, subDays, subMonths } from "date-fns";
import {
  AgencyDtoBuilder,
  ConnectedUserBuilder,
  type ConventionActorRole,
  type ConventionDto,
  ConventionDtoBuilder,
  conventionMagicLinkRoutes,
  currentJwtVersions,
  decodeMagicLinkJwtWithoutSignatureCheck,
  defaultMonthsThresholdForConventionsListing,
  expectArraysToEqualIgnoringOrder,
  expectEmailOfType,
  expectToEqual,
  frontRoutes,
  makeRouteAbsoluteUrl,
  type OtpJwtPayload,
  reasonableSchedule,
  removeAllParamsFromUrl,
  type Signatories,
  type UpdateConventionStatusRequestDto,
  unauthenticatedConventionRoutes,
  VALID_EMAILS,
} from "shared";
import type supertest from "supertest";
import type { InMemoryOutboxRepository } from "../../../../domains/core/events/adapters/InMemoryOutboxRepository";
import type { DomainEvent } from "../../../../domains/core/events/events";
import { toAgencyWithRights } from "../../../../utils/agency";
import {
  buildTestApp,
  type TestAppAndDeps,
} from "../../../../utils/buildTestApp";
import {
  createConventionMagicLinkPayload,
  makeEmailHash,
} from "../../../../utils/jwt";
import { processEventsForEmailToBeSent } from "../../../../utils/processEventsForEmailToBeSent";

describe("Add Convention Notifications, then checks the mails are sent (trigerred by events)", () => {
  const validator = new ConnectedUserBuilder()
    .withEmail("validator@mail.com")
    .withId("validator")
    .buildUser();

  const beneficiarySubmitDate = new Date();
  beneficiarySubmitDate.setDate(beneficiarySubmitDate.getDate() - 3);
  const beneficiarySignDate = new Date();
  beneficiarySignDate.setDate(beneficiarySignDate.getDate() - 2);
  const establishmentRepresentativeSignDate = new Date();
  establishmentRepresentativeSignDate.setDate(
    establishmentRepresentativeSignDate.getDate() - 1,
  );
  const validationDate = new Date();
  const externalId = "00000000005";

  it("saves valid convention in repository with full express app", async () => {
    const validConvention = new ConventionDtoBuilder().build();
    const { request, gateways, eventCrawler, inMemoryUow } =
      await buildTestApp();

    gateways.shortLinkGenerator.addMoreShortLinkIds([
      "shortLink1",
      "shortLink2",
      "shortLink3",
      "shortLink4",
      "shortLink5",
      "shortLink6",
    ]);

    inMemoryUow.agencyRepository.agencies = [
      toAgencyWithRights(
        new AgencyDtoBuilder().withId(validConvention.agencyId).build(),
        {
          [validator.id]: { isNotifiedByEmail: true, roles: ["validator"] },
        },
      ),
    ];
    inMemoryUow.userRepository.users = [validator];

    const res = await request
      .post(unauthenticatedConventionRoutes.createConvention.url)
      .send({ convention: validConvention });

    expectResponseBody(res, { id: validConvention.id });
    expect(
      await inMemoryUow.conventionRepository.getById(validConvention.id),
    ).toEqual(validConvention);
    expectEventsInOutbox(inMemoryUow.outboxRepository, [
      {
        topic: "ConventionSubmittedByBeneficiary",
        payload: { convention: validConvention, triggeredBy: null },
        publications: [],
      },
    ]);

    await processEventsForEmailToBeSent(eventCrawler);

    expectArraysToEqualIgnoringOrder(
      gateways.notification.getSentEmails().map((email) => email.kind),
      [
        "NEW_CONVENTION_CONFIRMATION_REQUEST_SIGNATURE",
        "NEW_CONVENTION_CONFIRMATION_REQUEST_SIGNATURE",
      ],
    );
  });

  it("Scenario: convention submitted, then signed, then validated", async () => {
    const ftAgency = new AgencyDtoBuilder().withKind("france-travail").build();

    const conventionDateEnd = subMonths(
      new Date(),
      defaultMonthsThresholdForConventionsListing - 1,
    );
    const conventionDateStart = subDays(conventionDateEnd, 9);
    const conventionDateSubmission = subDays(conventionDateStart, 4);

    const initialConvention = new ConventionDtoBuilder()
      .withAgencyId(ftAgency.id)
      .notSigned()
      .withStatus("READY_TO_SIGN")
      .withoutDateValidation()
      .withFederatedIdentity({ provider: "ftConnect", token: "fake" })
      .withDateSubmission(conventionDateSubmission.toISOString())
      .withDateStart(conventionDateStart.toISOString())
      .withDateEnd(conventionDateEnd.toISOString())
      .withUpdatedAt(conventionDateSubmission.toISOString())
      .withSchedule(reasonableSchedule, ["samedi", "dimanche"])
      .build();

    const appAndDeps = await buildTestApp();
    appAndDeps.gateways.timeGateway.defaultDate = new Date();
    appAndDeps.gateways.shortLinkGenerator.addMoreShortLinkIds([
      "link1",
      "link2",
      "link3",
      "link4",
      "link5",
      "link6",
      "link7",
      "link8",
    ]);

    appAndDeps.inMemoryUow.agencyRepository.agencies = [
      toAgencyWithRights(ftAgency, {
        [validator.id]: { roles: ["validator"], isNotifiedByEmail: true },
      }),
    ];
    appAndDeps.inMemoryUow.userRepository.users = [validator];

    appAndDeps.inMemoryUow.conventionExternalIdRepository.nextExternalId =
      externalId;

    const { beneficiarySignJwt, establishmentSignJwt } =
      await beneficiarySubmitsApplicationForTheFirstTime(
        appAndDeps,
        initialConvention,
        beneficiarySubmitDate,
      );

    await beneficiarySignsApplication(
      appAndDeps,
      beneficiarySignJwt,
      initialConvention,
    );

    await establishmentSignsApplication(
      appAndDeps,
      establishmentSignJwt,
      initialConvention,
    );
    const now = appAndDeps.gateways.timeGateway.now();
    const validatorReviewJwt = appAndDeps.generateConnectedUserJwt({
      userId: validator.id,
      version: currentJwtVersions.connectedUser,
      iat: Math.round(now.getTime() / 1000),
      exp: Math.round(addDays(now, 30).getTime() / 1000),
    });

    await validatorValidatesApplicationWhichTriggersConventionToBeSent(
      appAndDeps,
      validatorReviewJwt,
      initialConvention,
    );
  });

  const expectEventsInOutbox = (
    outbox: InMemoryOutboxRepository,
    events: Partial<DomainEvent>[],
  ) => {
    expect(outbox.events).toMatchObject(events);
  };

  const expectResponseBody = (
    res: supertest.Response,
    body: Record<string, unknown>,
  ) => {
    expect(res.body).toEqual(body);
    expect(res.status).toBe(200);
  };

  const numberOfEmailInitialySent = 3;

  const expectOtpManageConventionLink = ({
    link,
    convention,
    role,
    email,
    appConfig,
  }: {
    link: string;
    convention: ConventionDto;
    role: ConventionActorRole;
    email: string;
    appConfig: TestAppAndDeps["appConfig"];
  }) => {
    const jwt = new URL(link).searchParams.get("jwt");
    if (!jwt) throw new Error("Missing otp jwt");
    const { purpose, subject, version } =
      decodeMagicLinkJwtWithoutSignatureCheck<OtpJwtPayload>(jwt);

    expectToEqual(
      {
        path: removeAllParamsFromUrl(link),
        otpPayload: { purpose, subject, version },
      },
      {
        path: removeAllParamsFromUrl(
          makeRouteAbsoluteUrl({
            route: frontRoutes.manageConvention({ jwt: "jwt" }),
            baseUrl: appConfig.immersionFacileBaseUrl,
          }),
        ),
        otpPayload: {
          purpose: "manageConvention",
          subject: {
            conventionId: convention.id,
            role,
            emailHash: makeEmailHash(email),
          },
          version: currentJwtVersions.otp,
        },
      },
    );
  };

  const beneficiarySubmitsApplicationForTheFirstTime = async (
    {
      request,
      gateways,
      eventCrawler,
      inMemoryUow,
      generateConventionJwt,
      appConfig,
    }: TestAppAndDeps,
    convention: ConventionDto,
    submitDate: Date,
  ) => {
    gateways.timeGateway.setNextDate(submitDate);
    gateways.shortLinkGenerator.addMoreShortLinkIds([
      "shortLink1",
      "shortLink2",
      "shortLink3",
      "shortLink4",
    ]);

    const result = await request
      .post(unauthenticatedConventionRoutes.createConvention.url)
      .send({ convention });

    expect(result.status).toBe(200);

    expectToEqual(
      await inMemoryUow.conventionRepository.getById(convention.id),
      convention,
    );

    await processEventsForEmailToBeSent(eventCrawler);

    expect(inMemoryUow.notificationRepository.notifications).toHaveLength(2);
    const ftNotification =
      gateways.franceTravailGateway.broadcastParamsCalls[0];
    expectToEqual(ftNotification.eventType, "CONVENTION_UPDATED");
    expectToEqual(ftNotification.convention.id, convention.id);
    expectToEqual(ftNotification.convention.status, "READY_TO_SIGN");
    expectToEqual(
      ftNotification.convention.signatories.beneficiary.email,
      convention.signatories.beneficiary.email,
    );
    const sentEmails = gateways.notification.getSentEmails();
    expect(sentEmails).toHaveLength(numberOfEmailInitialySent - 1);
    expectArraysToEqualIgnoringOrder(
      sentEmails.map((e) => e.recipients),
      [[VALID_EMAILS[0]], [VALID_EMAILS[1]]],
    );

    const beneficiarySignEmail = expectEmailOfType(
      // biome-ignore lint/style/noNonNullAssertion: email is found by recipient
      sentEmails.find((email) =>
        email.recipients?.includes(convention.signatories.beneficiary.email),
      )!,
      "NEW_CONVENTION_CONFIRMATION_REQUEST_SIGNATURE",
    );
    expectOtpManageConventionLink({
      link: beneficiarySignEmail.params.conventionSignatureLink,
      convention,
      role: convention.signatories.beneficiary.role,
      email: convention.signatories.beneficiary.email,
      appConfig,
    });

    const establishmentSignEmail = expectEmailOfType(
      // biome-ignore lint/style/noNonNullAssertion: email is found by recipient
      sentEmails.find((email) =>
        email.recipients?.includes(
          convention.signatories.establishmentRepresentative.email,
        ),
      )!,
      "NEW_CONVENTION_CONFIRMATION_REQUEST_SIGNATURE",
    );
    expectOtpManageConventionLink({
      link: establishmentSignEmail.params.conventionSignatureLink,
      convention,
      role: convention.signatories.establishmentRepresentative.role,
      email: convention.signatories.establishmentRepresentative.email,
      appConfig,
    });

    const now = gateways.timeGateway.now();
    const beneficiarySignJwt = generateConventionJwt(
      createConventionMagicLinkPayload({
        id: convention.id,
        role: convention.signatories.beneficiary.role,
        email: convention.signatories.beneficiary.email,
        now,
      }),
    );
    const establishmentSignJwt = generateConventionJwt(
      createConventionMagicLinkPayload({
        id: convention.id,
        role: convention.signatories.establishmentRepresentative.role,
        email: convention.signatories.establishmentRepresentative.email,
        now,
      }),
    );

    return {
      beneficiarySignJwt,
      establishmentSignJwt,
    };
  };

  const beneficiarySignsApplication = async (
    { request, gateways, eventCrawler, inMemoryUow }: TestAppAndDeps,
    beneficiarySignJwt: string,
    initialConvention: ConventionDto,
  ) => {
    gateways.timeGateway.setNextDate(beneficiarySignDate);

    const response = await request
      .post(
        conventionMagicLinkRoutes.signConvention.url.replace(
          ":conventionId",
          initialConvention.id,
        ),
      )
      .set("Authorization", beneficiarySignJwt);

    expect(response.status).toBe(200);

    expectToEqual(
      await inMemoryUow.conventionRepository.getById(initialConvention.id),
      {
        ...initialConvention,
        status: "PARTIALLY_SIGNED",
        signatories: makeSignatories(initialConvention, {
          beneficiarySignedAt: beneficiarySignDate.toISOString(),
        }),
      },
    );

    await processEventsForEmailToBeSent(eventCrawler);

    const sentEmails = gateways.notification.getSentEmails();
    expect(sentEmails).toHaveLength(numberOfEmailInitialySent);
  };

  const establishmentSignsApplication = async (
    { request, gateways, eventCrawler, inMemoryUow, appConfig }: TestAppAndDeps,
    establishmentSignJwt: string,
    initialConvention: ConventionDto,
  ) => {
    gateways.timeGateway.setNextDate(establishmentRepresentativeSignDate);

    await request
      .post(
        conventionMagicLinkRoutes.signConvention.url.replace(
          ":conventionId",
          initialConvention.id,
        ),
      )
      .set("Authorization", establishmentSignJwt)
      .expect(200);

    expectToEqual(
      await inMemoryUow.conventionRepository.getById(initialConvention.id),
      {
        ...initialConvention,
        status: "IN_REVIEW",
        signatories: makeSignatories(initialConvention, {
          beneficiarySignedAt: beneficiarySignDate.toISOString(),
          establishmentRepresentativeSignedAt:
            establishmentRepresentativeSignDate.toISOString(),
        }),
      },
    );

    await processEventsForEmailToBeSent(eventCrawler);

    const sentEmails = gateways.notification.getSentEmails();
    expectArraysToEqualIgnoringOrder(
      sentEmails.map((email) => email.kind),
      [
        "NEW_CONVENTION_CONFIRMATION_REQUEST_SIGNATURE",
        "NEW_CONVENTION_CONFIRMATION_REQUEST_SIGNATURE",
        "SIGNEE_HAS_SIGNED_CONVENTION",
        "SIGNEE_HAS_SIGNED_CONVENTION",
      ],
    );

    const emailSentToBeneficiary = expectEmailOfType(
      // biome-ignore lint/style/noNonNullAssertion: email is found by kind and recipient
      sentEmails.find(
        (email) =>
          email.kind === "SIGNEE_HAS_SIGNED_CONVENTION" &&
          email.recipients?.includes(
            initialConvention.signatories.beneficiary.email,
          ),
      )!,
      "SIGNEE_HAS_SIGNED_CONVENTION",
    );
    expectOtpManageConventionLink({
      link: emailSentToBeneficiary.params.manageConventionLink,
      convention: initialConvention,
      role: initialConvention.signatories.beneficiary.role,
      email: initialConvention.signatories.beneficiary.email,
      appConfig,
    });

    const emailSentToEstablishment = expectEmailOfType(
      // biome-ignore lint/style/noNonNullAssertion: email is found by kind and recipient
      sentEmails.find(
        (email) =>
          email.kind === "SIGNEE_HAS_SIGNED_CONVENTION" &&
          email.recipients?.includes(
            initialConvention.signatories.establishmentRepresentative.email,
          ),
      )!,
      "SIGNEE_HAS_SIGNED_CONVENTION",
    );
    expectOtpManageConventionLink({
      link: emailSentToEstablishment.params.manageConventionLink,
      convention: initialConvention,
      role: initialConvention.signatories.establishmentRepresentative.role,
      email: initialConvention.signatories.establishmentRepresentative.email,
      appConfig,
    });
  };

  const validatorValidatesApplicationWhichTriggersConventionToBeSent = async (
    { request, gateways, eventCrawler, inMemoryUow, appConfig }: TestAppAndDeps,
    validatorReviewJwt: string,
    initialConvention: ConventionDto,
  ) => {
    const params: UpdateConventionStatusRequestDto = {
      status: "ACCEPTED_BY_VALIDATOR",
      conventionId: initialConvention.id,
      firstName: "John",
      lastName: "Doe",
      isAlsoAgencyReferent: false,
    };

    gateways.timeGateway.setNextDate(validationDate);
    gateways.shortLinkGenerator.addMoreShortLinkIds(["shortlinkId"]);

    await request
      .post(
        conventionMagicLinkRoutes.updateConventionStatus.url.replace(
          ":conventionId",
          initialConvention.id,
        ),
      )
      .set("Authorization", validatorReviewJwt)
      .send(params)
      .expect(200);

    expectToEqual(
      await inMemoryUow.conventionRepository.getById(initialConvention.id),
      {
        ...initialConvention,
        status: "ACCEPTED_BY_VALIDATOR",
        dateValidation: validationDate.toISOString(),
        signatories: makeSignatories(initialConvention, {
          beneficiarySignedAt: beneficiarySignDate.toISOString(),
          establishmentRepresentativeSignedAt:
            establishmentRepresentativeSignDate.toISOString(),
        }),
        validators: {
          agencyValidator: {
            firstName: params.firstName,
            lastName: params.lastName,
          },
        },
        statusJustification: undefined,
      },
    );

    await processEventsForEmailToBeSent(eventCrawler);

    const sentEmails = gateways.notification.getSentEmails();
    expectArraysToEqualIgnoringOrder(
      sentEmails.map((email) => email.kind),
      [
        "NEW_CONVENTION_CONFIRMATION_REQUEST_SIGNATURE",
        "NEW_CONVENTION_CONFIRMATION_REQUEST_SIGNATURE",
        "SIGNEE_HAS_SIGNED_CONVENTION",
        "SIGNEE_HAS_SIGNED_CONVENTION",
        "VALIDATED_CONVENTION_FINAL_CONFIRMATION",
        "VALIDATED_CONVENTION_FINAL_CONFIRMATION",
      ],
    );

    const makeExpectedOtpPayload = (
      role: ConventionActorRole,
      email: string,
    ): OtpJwtPayload => ({
      purpose: "manageConvention",
      subject: {
        conventionId: initialConvention.id,
        role,
        emailHash: makeEmailHash(email),
      },
      version: currentJwtVersions.otp,
    });

    const manageConventionPath = removeAllParamsFromUrl(
      makeRouteAbsoluteUrl({
        route: frontRoutes.manageConvention({ jwt: "jwt" }),
        baseUrl: appConfig.immersionFacileBaseUrl,
      }),
    );

    expectArraysToEqualIgnoringOrder(
      sentEmails
        .filter(
          (email) => email.kind === "VALIDATED_CONVENTION_FINAL_CONFIRMATION",
        )
        .map((email) => {
          const jwt = new URL(
            email.params.manageConventionLink,
          ).searchParams.get("jwt");
          if (!jwt) throw new Error("Missing otp jwt");
          const { purpose, subject, version } =
            decodeMagicLinkJwtWithoutSignatureCheck<OtpJwtPayload>(jwt);
          return {
            recipients: email.recipients,
            manageConventionPath: removeAllParamsFromUrl(
              email.params.manageConventionLink,
            ),
            otpPayload: { purpose, subject, version },
          };
        }),
      [
        {
          recipients: [initialConvention.signatories.beneficiary.email],
          manageConventionPath,
          otpPayload: makeExpectedOtpPayload(
            "beneficiary",
            initialConvention.signatories.beneficiary.email,
          ),
        },
        {
          recipients: [
            initialConvention.signatories.establishmentRepresentative.email,
          ],
          manageConventionPath,
          otpPayload: makeExpectedOtpPayload(
            "establishment-representative",
            initialConvention.signatories.establishmentRepresentative.email,
          ),
        },
      ],
    );
  };

  const makeSignatories = (
    convention: ConventionDto,
    {
      establishmentRepresentativeSignedAt,
      beneficiarySignedAt,
    }: {
      establishmentRepresentativeSignedAt?: string;
      beneficiarySignedAt?: string;
    },
  ): Signatories<typeof convention.internshipKind> => ({
    beneficiary: {
      ...convention.signatories.beneficiary,
      signedAt: beneficiarySignedAt,
    },
    establishmentRepresentative: {
      ...convention.signatories.establishmentRepresentative,
      signedAt: establishmentRepresentativeSignedAt,
    },
  });
});
