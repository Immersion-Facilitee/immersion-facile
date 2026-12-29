import {
  AgencyDtoBuilder,
  type AssessmentDto,
  ConventionDtoBuilder,
  errors,
  expectPromiseToFailWithError,
  getFormattedFirstNameAndLastName,
} from "shared";
import { toAgencyWithRights } from "../../../../utils/agency";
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
  type AssessmentEntityCreator,
  toAssessmentEntity,
} from "../../entities/AssessmentEntity";
import {
  makeNotifyBeneficiaryThatAssessmentNeedsSignature,
  type NotifyBeneficiaryThatAssessmentNeedsSignature,
} from "./NotifyBeneficiaryThatAssessmentNeedsSignature";

const convention = new ConventionDtoBuilder().build();
const agency = new AgencyDtoBuilder().withId(convention.agencyId).build();

const assessment: AssessmentDto = {
  conventionId: convention.id,
  status: "COMPLETED",
  endedWithAJob: false,
  establishmentFeedback: "Feedback",
  establishmentAdvices: "Advices",
  beneficiaryAgreement: true,
  beneficiaryFeedback: null,
  signedAt: null,
  createdAt: new Date().toISOString(),
};

describe("NotifyBeneficiaryThatAssessmentNeedsSignature", () => {
  const now = new Date("2025-01-10T08:00:00.000Z");
  let uow: InMemoryUnitOfWork;
  let usecase: NotifyBeneficiaryThatAssessmentNeedsSignature;
  let expectSavedNotificationsAndEvents: ExpectSavedNotificationsAndEvents;

  beforeEach(() => {
    uow = createInMemoryUow();
    const timeGateway = new CustomTimeGateway(now);
    usecase = makeNotifyBeneficiaryThatAssessmentNeedsSignature({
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

  it("throws when convention not found", async () => {
    await expectPromiseToFailWithError(
      usecase.execute({ convention, assessment }),
      errors.convention.notFound({ conventionId: convention.id }),
    );
    expectSavedNotificationsAndEvents({ emails: [] });
  });

  it("throws when assessment not found", async () => {
    uow.conventionRepository.setConventions([convention]);
    uow.agencyRepository.agencies = [toAgencyWithRights(agency)];

    await expectPromiseToFailWithError(
      usecase.execute({ convention, assessment }),
      errors.assessment.notFound(convention.id),
    );
    expectSavedNotificationsAndEvents({ emails: [] });
  });

  it("does not send notification when assessment status is DID_NOT_SHOW", async () => {
    const assessmentDidNotShow: AssessmentDto = {
      ...assessment,
      status: "DID_NOT_SHOW",
    };
    uow.conventionRepository.setConventions([convention]);
    uow.agencyRepository.agencies = [toAgencyWithRights(agency)];
    uow.assessmentRepository.assessments = [
      toAssessmentEntity({
        assessment: assessmentDidNotShow,
        numberOfHoursActuallyMade: null,
        creatorEmail: convention.establishmentTutor.email,
      }),
    ];

    await usecase.execute({ convention, assessment: assessmentDidNotShow });

    expectSavedNotificationsAndEvents({ emails: [] });
  });

  it("notifies beneficiary without createdBy when missing", async () => {
    uow.conventionRepository.setConventions([convention]);
    uow.agencyRepository.agencies = [toAgencyWithRights(agency)];
    uow.assessmentRepository.assessments = [
      toAssessmentEntity({
        assessment,
        numberOfHoursActuallyMade: null,
        creatorEmail: convention.establishmentTutor.email,
      }),
    ];

    await usecase.execute({ convention, assessment });

    expectSavedNotificationsAndEvents({
      emails: [
        {
          kind: "ASSESSMENT_NEEDS_SIGNATURE_BENEFICIARY_NOTIFICATION",
          params: {
            conventionId: convention.id,
            beneficiaryFirstName: getFormattedFirstNameAndLastName({
              firstName: convention.signatories.beneficiary.firstName,
            }),
            beneficiaryLastName: getFormattedFirstNameAndLastName({
              lastName: convention.signatories.beneficiary.lastName,
            }),
            businessName: convention.businessName,
            internshipKind: convention.internshipKind,
            assessmentSignatureLink: fakeGenerateOtpLinkUrlFn({
              purpose: "accessAssessment",
              subject: {
                conventionId: convention.id,
                role: "beneficiary",
                emailHash: makeEmailHash(
                  convention.signatories.beneficiary.email,
                ),
              },
              now,
            }),
            recipientEmail: convention.signatories.beneficiary.email,
            recipientPhoneNumber: convention.signatories.beneficiary.phone,
          },
          recipients: [convention.signatories.beneficiary.email],
        },
      ],
    });
  });

  it("notifies beneficiary with createdBy when present", async () => {
    const createdBy: AssessmentEntityCreator = {
      role: "counsellor",
      email: "marie@agence.fr",
      firstName: "Marie",
      lastName: "Dupont",
      organizationName: "Mission Locale",
    };
    const { email: _email, ...createdByWithoutEmail } = createdBy;
    const assessmentWithCreator: AssessmentDto = {
      ...assessment,
      createdBy: createdByWithoutEmail,
    };
    uow.conventionRepository.setConventions([convention]);
    uow.agencyRepository.agencies = [toAgencyWithRights(agency)];
    uow.assessmentRepository.assessments = [
      {
        _entityName: "Assessment",
        ...assessmentWithCreator,
        createdBy,
        numberOfHoursActuallyMade: null,
      },
    ];

    await usecase.execute({ convention, assessment: assessmentWithCreator });

    expectSavedNotificationsAndEvents({
      emails: [
        {
          kind: "ASSESSMENT_NEEDS_SIGNATURE_BENEFICIARY_NOTIFICATION",
          params: {
            conventionId: convention.id,
            beneficiaryFirstName: getFormattedFirstNameAndLastName({
              firstName: convention.signatories.beneficiary.firstName,
            }),
            beneficiaryLastName: getFormattedFirstNameAndLastName({
              lastName: convention.signatories.beneficiary.lastName,
            }),
            businessName: convention.businessName,
            internshipKind: convention.internshipKind,
            assessmentSignatureLink: fakeGenerateOtpLinkUrlFn({
              purpose: "accessAssessment",
              subject: {
                conventionId: convention.id,
                role: "beneficiary",
                emailHash: makeEmailHash(
                  convention.signatories.beneficiary.email,
                ),
              },
              now,
            }),
            recipientEmail: convention.signatories.beneficiary.email,
            recipientPhoneNumber: convention.signatories.beneficiary.phone,
            createdBy: createdByWithoutEmail,
          },
          recipients: [convention.signatories.beneficiary.email],
        },
      ],
    });
  });
});
