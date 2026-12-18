import {
  errors,
  getDisplayedBusinessName,
  getFormattedFirstNameAndLastName,
  withConventionSchema,
} from "shared";
import { agencyWithRightToAgencyDto } from "../../../../utils/agency";
import type { SaveNotificationAndRelatedEvent } from "../../../core/notifications/helpers/Notification";
import { useCaseBuilder } from "../../../core/useCaseBuilder";
import { getAllConventionRecipientsEmail } from "../../entities/Convention";

export type NotifyAllActorsThatConventionIsRejected = ReturnType<
  typeof makeNotifyAllActorsThatConventionIsRejected
>;

type Deps = {
  saveNotificationAndRelatedEvent: SaveNotificationAndRelatedEvent;
};

export const makeNotifyAllActorsThatConventionIsRejected = useCaseBuilder(
  "NotifyAllActorsThatConventionIsRejected",
)
  .withInput(withConventionSchema)
  .withDeps<Deps>()
  .build(async ({ inputParams: { convention }, uow, deps }) => {
    const [agency] = await uow.agencyRepository.getByIds([convention.agencyId]);
    if (!agency)
      throw errors.agency.notFound({ agencyId: convention.agencyId });

    const beneficiary = convention.signatories.beneficiary;

    const recipients = getAllConventionRecipientsEmail(
      convention,
      await agencyWithRightToAgencyDto(uow, agency),
    );

    await deps.saveNotificationAndRelatedEvent(uow, {
      kind: "email",
      templatedContent: {
        kind: "REJECTED_CONVENTION_NOTIFICATION",
        recipients,
        params: {
          agencyName: agency.name,
          conventionId: convention.id,
          internshipKind: convention.internshipKind,
          beneficiaryFirstName: getFormattedFirstNameAndLastName({
            firstName: beneficiary.firstName,
          }),
          beneficiaryLastName: getFormattedFirstNameAndLastName({
            lastName: beneficiary.lastName,
          }),
          businessName: getDisplayedBusinessName(convention),
          rejectionReason: convention.statusJustification || "",
          signature: agency.signature,
          immersionProfession: convention.immersionAppellation.appellationLabel,
          agencyLogoUrl: agency.logoUrl ?? undefined,
        },
      },
      followedIds: {
        conventionId: convention.id,
        agencyId: convention.agencyId,
        establishmentSiret: convention.siret,
      },
    });
  });
