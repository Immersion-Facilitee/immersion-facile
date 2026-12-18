import {
  type DeleteAssessmentRequestDto,
  deleteAssessmentRequestDtoSchema,
  errors,
  getFormattedFirstNameAndLastName,
  triggeredBySchema,
  type WithTriggeredBy,
} from "shared";
import { z } from "zod";
import type { GenerateOtpLinkUrl } from "../../../../config/bootstrap/magicLinkUrl";
import { makeEmailHash } from "../../../../utils/jwt";
import type { SaveNotificationAndRelatedEvent } from "../../../core/notifications/helpers/Notification";
import type { TimeGateway } from "../../../core/time-gateway/ports/TimeGateway";
import { useCaseBuilder } from "../../../core/useCaseBuilder";

type NotifyActorsThatAssessmentDeletedInput = DeleteAssessmentRequestDto &
  WithTriggeredBy;

export type NotifyActorsThatAssessmentDeleted = ReturnType<
  typeof makeNotifyActorsThatAssessmentDeleted
>;

export const makeNotifyActorsThatAssessmentDeleted = useCaseBuilder(
  "NotifyActorsThatAssessmentDeleted",
)
  .withInput<NotifyActorsThatAssessmentDeletedInput>(
    deleteAssessmentRequestDtoSchema.and(
      z.object({ triggeredBy: triggeredBySchema.nullable() }),
    ),
  )
  .withOutput<void>()
  .withDeps<{
    saveNotificationAndRelatedEvent: SaveNotificationAndRelatedEvent;
    generateOtpLinkUrl: GenerateOtpLinkUrl;
    timeGateway: TimeGateway;
  }>()
  .build(async ({ inputParams, uow, deps }) => {
    const convention = await uow.conventionRepository.getById(
      inputParams.conventionId,
    );
    if (!convention)
      throw errors.convention.notFound({
        conventionId: inputParams.conventionId,
      });

    const assessmentCreationLink = deps.generateOtpLinkUrl({
      purpose: "fillAssessment",
      subject: {
        conventionId: convention.id,
        role: "establishment-tutor",
        emailHash: makeEmailHash(convention.establishmentTutor.email),
      },
      now: deps.timeGateway.now(),
    });

    const beneficiaryName = getFormattedFirstNameAndLastName({
      firstName: convention.signatories.beneficiary.firstName,
      lastName: convention.signatories.beneficiary.lastName,
    });
    const establishmentTutorName = getFormattedFirstNameAndLastName({
      firstName: convention.establishmentTutor.firstName,
      lastName: convention.establishmentTutor.lastName,
    });

    await Promise.all([
      deps.saveNotificationAndRelatedEvent(uow, {
        kind: "email",
        templatedContent: {
          kind: "ASSESSMENT_DELETED_ESTABLISHMENT_NOTIFICATION",
          recipients: [convention.establishmentTutor.email],
          params: {
            assessmentCreationLink,
            beneficiaryName,
            establishmentTutorName,
            justification: inputParams.deleteAssessmentJustification,
            internshipKind: convention.internshipKind,
            recipientEmail: convention.establishmentTutor.email,
            recipientPhoneNumber: convention.establishmentTutor.phone,
          },
        },
        followedIds: {
          conventionId: convention.id,
          agencyId: convention.agencyId,
          establishmentSiret: convention.siret,
          ...(inputParams.triggeredBy?.kind === "connected-user"
            ? { userId: inputParams.triggeredBy.userId }
            : {}),
        },
      }),
      deps.saveNotificationAndRelatedEvent(uow, {
        kind: "email",
        templatedContent: {
          kind: "ASSESSMENT_DELETED_BENEFICIARY_NOTIFICATION",
          recipients: [convention.signatories.beneficiary.email],
          params: {
            beneficiaryName,
            conventionId: convention.id,
            internshipKind: convention.internshipKind,
          },
        },
        followedIds: {
          conventionId: convention.id,
          agencyId: convention.agencyId,
          establishmentSiret: convention.siret,
          ...(inputParams.triggeredBy?.kind === "connected-user"
            ? { userId: inputParams.triggeredBy.userId }
            : {}),
        },
      }),
    ]);
  });
