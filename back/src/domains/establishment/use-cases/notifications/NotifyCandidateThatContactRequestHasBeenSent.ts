import {
  type ContactEstablishmentEventPayload,
  contactEstablishmentEventPayloadSchema,
  errors,
  frontRoutes,
  getFormattedFirstNameAndLastName,
  makeRouteAbsoluteUrl,
} from "shared";
import type { AppConfig } from "../../../../config/bootstrap/appConfig";
import type { SaveNotificationAndRelatedEvent } from "../../../core/notifications/helpers/Notification";
import { useCaseBuilder } from "../../../core/useCaseBuilder";

export type NotifyCandidateThatContactRequestHasBeenSent = ReturnType<
  typeof makeNotifyCandidateThatContactRequestHasBeenSent
>;
export const makeNotifyCandidateThatContactRequestHasBeenSent = useCaseBuilder(
  "NotifyBeneficiaryThatContactRequestHasBeenSent",
)
  .withInput<ContactEstablishmentEventPayload>(
    contactEstablishmentEventPayloadSchema,
  )
  .withOutput<void>()
  .withCurrentUser<void>()
  .withDeps<{
    saveNotificationAndRelatedEvent: SaveNotificationAndRelatedEvent;
    config: AppConfig;
  }>()
  .build(
    async ({
      inputParams,
      uow,
      deps: { saveNotificationAndRelatedEvent, config },
    }) => {
      const discussion = await uow.discussionRepository.getById(
        inputParams.discussionId,
      );

      if (!discussion)
        throw errors.discussion.notFound({
          discussionId: inputParams.discussionId,
        });

      if (discussion.contactMode !== "EMAIL") return;

      await saveNotificationAndRelatedEvent(uow, {
        kind: "email",
        templatedContent: {
          kind: "CONTACT_BY_EMAIL_CANDIDATE_CONFIRMATION",
          recipients: [discussion.potentialBeneficiary.email],
          params: {
            kind: discussion.kind,
            businessName: discussion.businessName,
            beneficiaryFirstName: getFormattedFirstNameAndLastName({
              firstName: discussion.potentialBeneficiary.firstName,
            }),
            beneficiaryLastName: getFormattedFirstNameAndLastName({
              lastName: discussion.potentialBeneficiary.lastName,
            }),
            beneficiaryDashboardUrl: makeRouteAbsoluteUrl({
              route: frontRoutes.beneficiaryDashboard(),
              baseUrl: config.immersionFacileBaseUrl,
            }),
          },
        },
        followedIds: {
          establishmentSiret: discussion.siret,
        },
      });
    },
  );
