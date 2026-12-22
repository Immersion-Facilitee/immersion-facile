import {
  errors,
  getDisplayedBusinessName,
  getFormattedFirstNameAndLastName,
  type WithAssessmentDto,
  type WithConventionDto,
  withAssessmentSchema,
  withConventionSchema,
} from "shared";
import type { GenerateOtpLinkUrl } from "../../../../config/bootstrap/magicLinkUrl";
import { makeEmailHash } from "../../../../utils/jwt";
import type { SaveNotificationAndRelatedEvent } from "../../../core/notifications/helpers/Notification";
import type { TimeGateway } from "../../../core/time-gateway/ports/TimeGateway";
import { useCaseBuilder } from "../../../core/useCaseBuilder";
import { toNonLegacyAssessmentDto } from "../../entities/AssessmentEntity";

export type NotifyBeneficiaryThatAssessmentNeedsSignature = ReturnType<
  typeof makeNotifyBeneficiaryThatAssessmentNeedsSignature
>;

export const makeNotifyBeneficiaryThatAssessmentNeedsSignature = useCaseBuilder(
  "NotifyBeneficiaryThatAssessmentNeedsSignature",
)
  .withInput<WithConventionDto & WithAssessmentDto>(
    withConventionSchema.and(withAssessmentSchema),
  )
  .withOutput<void>()
  .withCurrentUser<void>()
  .withDeps<{
    saveNotificationAndRelatedEvent: SaveNotificationAndRelatedEvent;
    generateOtpLinkUrl: GenerateOtpLinkUrl;
    timeGateway: TimeGateway;
  }>()
  .build(async ({ uow, inputParams, deps }) => {
    const convention = await uow.conventionRepository.getById(
      inputParams.convention.id,
    );

    if (!convention)
      throw errors.convention.notFound({
        conventionId: inputParams.convention.id,
      });

    const assessment = (
      await uow.assessmentRepository.getByConventionIds([
        inputParams.convention.id,
      ])
    ).at(0);

    if (!assessment)
      throw errors.assessment.notFound(inputParams.convention.id);

    if (assessment.status === "DID_NOT_SHOW") return;

    const beneficiary = convention.signatories.beneficiary;
    const createdBy = toNonLegacyAssessmentDto(assessment)?.createdBy;

    await deps.saveNotificationAndRelatedEvent(uow, {
      kind: "email",
      templatedContent: {
        kind: "ASSESSMENT_NEEDS_SIGNATURE_BENEFICIARY_NOTIFICATION",
        recipients: [beneficiary.email],
        params: {
          conventionId: convention.id,
          beneficiaryFirstName: getFormattedFirstNameAndLastName({
            firstName: beneficiary.firstName,
          }),
          beneficiaryLastName: getFormattedFirstNameAndLastName({
            lastName: beneficiary.lastName,
          }),
          businessName: getDisplayedBusinessName(convention),
          internshipKind: convention.internshipKind,
          assessmentSignatureLink: deps.generateOtpLinkUrl({
            purpose: "accessAssessment",
            subject: {
              conventionId: convention.id,
              role: "beneficiary",
              emailHash: makeEmailHash(beneficiary.email),
            },
            now: deps.timeGateway.now(),
          }),
          recipientEmail: beneficiary.email,
          recipientPhoneNumber: beneficiary.phone,
          ...(createdBy ? { createdBy } : {}),
        },
      },
      followedIds: {
        conventionId: convention.id,
        agencyId: convention.agencyId,
        establishmentSiret: convention.siret,
      },
    });
  });
