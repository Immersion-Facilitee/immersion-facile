import {
  type AbsoluteUrl,
  type AssessmentDto,
  type AssessmentStatus,
  ConventionDtoBuilder,
  type ConventionId,
  type ExtractFromExisting,
  errors,
  expectPromiseToFailWithError,
  getFormattedFirstnameAndLastname,
  reasonableSchedule,
  type Signatory,
} from "shared";
import { makeEmailHash } from "../../../../utils/jwt";
import { fakeGenerateOtpLinkUrlFn } from "../../../../utils/jwtTestHelper";
import {
  type ExpectSavedNotificationsAndEvents,
  makeExpectSavedNotificationsAndEvents,
} from "../../../../utils/makeExpectSavedNotificationAndEvent.helpers";
import { makeSaveNotificationAndRelatedEvent } from "../../../core/notifications/helpers/Notification";
import { CustomTimeGateway } from "../../../core/time-gateway/adapters/CustomTimeGateway";
import {
  createInMemoryUow,
  type InMemoryUnitOfWork,
} from "../../../core/unit-of-work/adapters/createInMemoryUow";
import { InMemoryUowPerformer } from "../../../core/unit-of-work/adapters/InMemoryUowPerformer";
import { UuidV4Generator } from "../../../core/uuid-generator/adapters/UuidGeneratorImplementations";
import {
  makeNotifyBeneficiaryThatAssessmentIsCreated,
  type NotifyBeneficiaryThatAssessmentIsCreated,
} from "./NotifyBeneficiaryThatAssessmentIsCreated";

const convention = new ConventionDtoBuilder().build();
const assessment: Extract<
  AssessmentDto,
  {
    status: ExtractFromExisting<AssessmentStatus, "PARTIALLY_COMPLETED">;
  }
> = {
  endedWithAJob: false,
  conventionId: convention.id,
  status: "PARTIALLY_COMPLETED",
  lastDayOfPresence: new Date("2025-01-07").toISOString(),
  numberOfMissedHours: 4,
  establishmentFeedback: "osef",
  establishmentAdvices: "osef",
  beneficiaryAgreement: true,
  beneficiaryFeedback: "my super feedback",
  signedAt: new Date("2025-01-01").toISOString(),
  createdAt: new Date("2025-01-01").toISOString(),
};

describe("NotifyBeneficiaryThatAssessmentIsCreated", () => {
  const now = new Date("2025-01-10T08:00:00.000Z");
  let uow: InMemoryUnitOfWork;
  let usecase: NotifyBeneficiaryThatAssessmentIsCreated;
  let expectSavedNotificationsAndEvents: ExpectSavedNotificationsAndEvents;

  const makeAssessmentDocumentLink = ({
    conventionId,
    signatory: { role, email },
  }: {
    conventionId: ConventionId;
    signatory: Signatory;
  }): AbsoluteUrl =>
    fakeGenerateOtpLinkUrlFn({
      purpose: "accessAssessment",
      subject: {
        conventionId,
        role,
        emailHash: makeEmailHash(email),
      },
      now,
    });

  beforeEach(() => {
    uow = createInMemoryUow();
    const timeGateway = new CustomTimeGateway(now);
    usecase = makeNotifyBeneficiaryThatAssessmentIsCreated({
      uowPerformer: new InMemoryUowPerformer(uow),
      deps: {
        saveNotificationAndRelatedEvent: makeSaveNotificationAndRelatedEvent(
          new UuidV4Generator(),
          timeGateway,
        ),
        generateOtpLinkUrl: fakeGenerateOtpLinkUrlFn,
        timeGateway,
      },
    });
    expectSavedNotificationsAndEvents = makeExpectSavedNotificationsAndEvents(
      uow.notificationRepository,
      uow.outboxRepository,
    );
  });

  describe("wrong paths", () => {
    it("Throw when no convention is found", async () => {
      await expectPromiseToFailWithError(
        usecase.execute({ assessment }),
        errors.convention.notFound({ conventionId: assessment.conventionId }),
      );

      expectSavedNotificationsAndEvents({
        emails: [],
      });
    });
  });

  describe("right paths", () => {
    it("Send an email to beneficiary", async () => {
      uow.conventionRepository.setConventions([convention]);

      await usecase.execute({ assessment });

      expectSavedNotificationsAndEvents({
        emails: [
          {
            kind: "ASSESSMENT_CREATED_BENEFICIARY_NOTIFICATION",
            params: {
              internshipKind: convention.internshipKind,
              conventionId: convention.id,
              beneficiaryFirstName: getFormattedFirstnameAndLastname({
                firstname: convention.signatories.beneficiary.firstName,
              }),
              beneficiaryLastName: getFormattedFirstnameAndLastname({
                lastname: convention.signatories.beneficiary.lastName,
              }),
              assessmentDocumentLink: makeAssessmentDocumentLink({
                conventionId: convention.id,
                signatory: convention.signatories.beneficiary,
              }),
              recipientEmail: convention.signatories.beneficiary.email,
              recipientPhoneNumber: convention.signatories.beneficiary.phone,
            },
            recipients: [convention.signatories.beneficiary.email],
          },
        ],
      });
    });

    it("Sends one email to the beneficiary and one to the legal representative for mini-stage CCI", async () => {
      const dateStart = new Date("2024-10-07").toISOString();
      const dateEnd = new Date("2024-10-11").toISOString();
      const cciConventionWithRepresentative = new ConventionDtoBuilder()
        .withInternshipKind("mini-stage-cci")
        .withDateStart(dateStart)
        .withDateEnd(dateEnd)
        .withSchedule(() =>
          reasonableSchedule({
            start: new Date(dateStart),
            end: new Date(dateEnd),
          }),
        )
        .withBeneficiaryRepresentative({
          role: "beneficiary-representative",
          firstName: "Legal",
          lastName: "Representative",
          phone: "+33601010102",
          email: "legal.rep@mail.fr",
        })
        .build();
      const miniStageAssessment: AssessmentDto = {
        ...assessment,
        conventionId: cciConventionWithRepresentative.id,
      };
      uow.conventionRepository.setConventions([
        cciConventionWithRepresentative,
      ]);

      await usecase.execute({ assessment: miniStageAssessment });

      const emailParams = {
        internshipKind: cciConventionWithRepresentative.internshipKind,
        conventionId: cciConventionWithRepresentative.id,
        beneficiaryFirstName: getFormattedFirstnameAndLastname({
          firstname:
            cciConventionWithRepresentative.signatories.beneficiary.firstName,
        }),
        beneficiaryLastName: getFormattedFirstnameAndLastname({
          lastname:
            cciConventionWithRepresentative.signatories.beneficiary.lastName,
        }),
      };

      expectSavedNotificationsAndEvents({
        emails: [
          {
            kind: "ASSESSMENT_CREATED_BENEFICIARY_NOTIFICATION",
            params: {
              ...emailParams,
              assessmentDocumentLink: makeAssessmentDocumentLink({
                conventionId: cciConventionWithRepresentative.id,
                signatory:
                  cciConventionWithRepresentative.signatories.beneficiary,
              }),
              recipientEmail:
                cciConventionWithRepresentative.signatories.beneficiary.email,
              recipientPhoneNumber:
                cciConventionWithRepresentative.signatories.beneficiary.phone,
            },
            recipients: [
              cciConventionWithRepresentative.signatories.beneficiary.email,
            ],
          },
          {
            kind: "ASSESSMENT_CREATED_BENEFICIARY_NOTIFICATION",
            params: {
              ...emailParams,
              assessmentDocumentLink: makeAssessmentDocumentLink({
                conventionId: cciConventionWithRepresentative.id,
                signatory:
                  // biome-ignore lint/style/noNonNullAssertion: <I know that it's define and we are in test file >
                  cciConventionWithRepresentative.signatories
                    .beneficiaryRepresentative!,
              }),
              recipientEmail: "legal.rep@mail.fr",
              recipientPhoneNumber: "+33601010102",
            },
            recipients: [
              // biome-ignore lint/style/noNonNullAssertion: <I know that it's define and we are in test file>
              cciConventionWithRepresentative.signatories
                .beneficiaryRepresentative!.email,
            ],
          },
        ],
      });
    });
  });
});
