import {
  type ConventionActorRole,
  type Email,
  errors,
  getFormattedFirstNameAndLastName,
  type WithAssessmentDto,
  withAssessmentSchema,
} from "shared";
import type { GenerateOtpLinkUrl } from "../../../../config/bootstrap/magicLinkUrl";
import { makeEmailHash } from "../../../../utils/jwt";
import type { SaveNotificationAndRelatedEvent } from "../../../core/notifications/helpers/Notification";
import type { TimeGateway } from "../../../core/time-gateway/ports/TimeGateway";
import { useCaseBuilder } from "../../../core/useCaseBuilder";

export type NotifyBeneficiaryThatAssessmentIsCreated = ReturnType<
  typeof makeNotifyBeneficiaryThatAssessmentIsCreated
>;
export const makeNotifyBeneficiaryThatAssessmentIsCreated = useCaseBuilder(
  "NotifyBeneficiaryThatAssessmentIsCreated",
)
  .withInput<WithAssessmentDto>(withAssessmentSchema)
  .withOutput<void>()
  .withCurrentUser<void>()
  .withDeps<{
    saveNotificationAndRelatedEvent: SaveNotificationAndRelatedEvent;
    generateOtpLinkUrl: GenerateOtpLinkUrl;
    timeGateway: TimeGateway;
  }>()
  .build(async ({ uow, inputParams, deps }) => {
    const convention = await uow.conventionRepository.getById(
      inputParams.assessment.conventionId,
    );

    if (!convention)
      throw errors.convention.notFound({
        conventionId: inputParams.assessment.conventionId,
      });

    const followedIds = {
      conventionId: convention.id,
      agencyId: convention.agencyId,
      establishmentSiret: convention.siret,
    };

    const makeAssessmentDocumentLink = ({
      role,
      email,
    }: {
      role: ConventionActorRole;
      email: Email;
    }) =>
      deps.generateOtpLinkUrl({
        purpose: "accessAssessment",
        subject: {
          conventionId: convention.id,
          role,
          emailHash: makeEmailHash(email),
        },
        now: deps.timeGateway.now(),
      });

    await deps.saveNotificationAndRelatedEvent(uow, {
      kind: "email",
      templatedContent: {
        kind: "ASSESSMENT_CREATED_BENEFICIARY_NOTIFICATION",
        recipients: [convention.signatories.beneficiary.email],
        params: {
          internshipKind: convention.internshipKind,
          conventionId: convention.id,
          beneficiaryLastName: getFormattedFirstNameAndLastName({
            lastName: convention.signatories.beneficiary.lastName,
          }),
          beneficiaryFirstName: getFormattedFirstNameAndLastName({
            firstName: convention.signatories.beneficiary.firstName,
          }),
          assessmentDocumentLink: makeAssessmentDocumentLink({
            role: "beneficiary",
            email: convention.signatories.beneficiary.email,
          }),
          recipientEmail: convention.signatories.beneficiary.email,
          recipientPhoneNumber: convention.signatories.beneficiary.phone,
        },
      },
      followedIds,
    });

    if (
      convention.internshipKind === "mini-stage-cci" &&
      convention.signatories.beneficiaryRepresentative
    ) {
      await deps.saveNotificationAndRelatedEvent(uow, {
        kind: "email",
        templatedContent: {
          kind: "ASSESSMENT_CREATED_BENEFICIARY_NOTIFICATION",
          recipients: [convention.signatories.beneficiaryRepresentative.email],
          params: {
            internshipKind: convention.internshipKind,
            conventionId: convention.id,
            beneficiaryLastName: getFormattedFirstNameAndLastName({
              lastName: convention.signatories.beneficiary.lastName,
            }),
            beneficiaryFirstName: getFormattedFirstNameAndLastName({
              firstName: convention.signatories.beneficiary.firstName,
            }),
            assessmentDocumentLink: makeAssessmentDocumentLink({
              role: "beneficiary-representative",
              email: convention.signatories.beneficiaryRepresentative.email,
            }),
            recipientEmail:
              convention.signatories.beneficiaryRepresentative.email,
            recipientPhoneNumber:
              convention.signatories.beneficiaryRepresentative.phone,
          },
        },
        followedIds,
      });
    }
  });
