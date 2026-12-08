import {
  type ConventionEstablishmentRole,
  errors,
  getDisplayedBusinessName,
  getFormattedFirstNameAndLastName,
  type WithAssessmentDto,
  withAssessmentSchema,
} from "shared";
import type { GenerateOtpLinkUrl } from "../../../../config/bootstrap/magicLinkUrl";
import { makeEmailHash } from "../../../../utils/jwt";
import type { SaveNotificationAndRelatedEvent } from "../../../core/notifications/helpers/Notification";
import type { TimeGateway } from "../../../core/time-gateway/ports/TimeGateway";
import { useCaseBuilder } from "../../../core/useCaseBuilder";

export type NotifyEstablishmentThatAssessmentWasCreated = ReturnType<
  typeof makeNotifyEstablishmentThatAssessmentWasCreated
>;
export const makeNotifyEstablishmentThatAssessmentWasCreated = useCaseBuilder(
  "NotifyEstablishmentThatAssessmentWasCreated",
)
  .withInput<WithAssessmentDto>(withAssessmentSchema)
  .withOutput<void>()
  .withDeps<{
    saveNotificationAndRelatedEvent: SaveNotificationAndRelatedEvent;
    generateOtpLinkUrl: GenerateOtpLinkUrl;
    timeGateway: TimeGateway;
  }>()
  .build(
    async ({
      inputParams: { assessment },
      uow,
      deps: {
        saveNotificationAndRelatedEvent,
        generateOtpLinkUrl,
        timeGateway,
      },
    }) => {
      const convention = await uow.conventionRepository.getById(
        assessment.conventionId,
      );

      if (!convention)
        throw errors.convention.notFound({
          conventionId: assessment.conventionId,
        });

      const sendEmailForRole = (role: ConventionEstablishmentRole) => {
        const recipient =
          role === "establishment-representative"
            ? convention.signatories.establishmentRepresentative
            : convention.establishmentTutor;

        return saveNotificationAndRelatedEvent(uow, {
          kind: "email",
          templatedContent: {
            kind: "ASSESSMENT_CREATED_ESTABLISHMENT_NOTIFICATION",
            recipients: [recipient.email],
            params: {
              recipientEmail: recipient.email,
              recipientPhoneNumber: recipient.phone,
              beneficiaryFullName: getFormattedFirstNameAndLastName({
                firstName: convention.signatories.beneficiary.firstName,
                lastName: convention.signatories.beneficiary.lastName,
              }),
              recipientFullName: getFormattedFirstNameAndLastName({
                firstName: recipient.firstName,
                lastName: recipient.lastName,
              }),
              internshipKind: convention.internshipKind,
              businessName: getDisplayedBusinessName(convention),
              linkToAssessment: generateOtpLinkUrl({
                purpose: "accessAssessment",
                subject: {
                  conventionId: convention.id,
                  role,
                  emailHash: makeEmailHash(recipient.email),
                },
                now: timeGateway.now(),
              }),
            },
          },
          followedIds: {
            establishmentSiret: convention.siret,
            conventionId: assessment.conventionId,
          },
        });
      };

      await Promise.all([
        sendEmailForRole("establishment-representative"),
        ...(convention.signatories.establishmentRepresentative.email ===
        convention.establishmentTutor.email
          ? []
          : [sendEmailForRole("establishment-tutor")]),
      ]);
    },
  );
