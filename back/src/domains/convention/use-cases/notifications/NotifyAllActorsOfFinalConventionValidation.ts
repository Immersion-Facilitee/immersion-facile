import { uniqBy } from "ramda";
import {
  type AbsoluteUrl,
  type ConventionRole,
  type Email,
  errors,
  executeInSequence,
  frontRoutes,
  isConventionActorRole,
  loginPersonaByConventionRole,
  makeRouteAbsoluteUrl,
  type PhoneNumber,
  type TemplatedEmail,
  withConventionSchema,
} from "shared";
import type { AppConfig } from "../../../../config/bootstrap/appConfig";
import type { GenerateOtpLinkUrl } from "../../../../config/bootstrap/magicLinkUrl";
import { agencyWithRightToAgencyDto } from "../../../../utils/agency";
import { makeEmailHash } from "../../../../utils/jwt";
import type { SaveNotificationAndRelatedEvent } from "../../../core/notifications/helpers/Notification";
import type { TimeGateway } from "../../../core/time-gateway/ports/TimeGateway";
import { useCaseBuilder } from "../../../core/useCaseBuilder";

export type NotifyAllActorsOfFinalConventionValidation = ReturnType<
  typeof makeNotifyAllActorsOfFinalConventionValidation
>;

type Deps = {
  saveNotificationAndRelatedEvent: SaveNotificationAndRelatedEvent;
  config: AppConfig;
  generateOtpLinkUrl: GenerateOtpLinkUrl;
  timeGateway: TimeGateway;
};

type EmailAndRole = {
  role: ConventionRole;
  email: Email;
  phone: PhoneNumber | undefined;
};

export const makeNotifyAllActorsOfFinalConventionValidation = useCaseBuilder(
  "NotifyAllActorsOfFinalConventionValidation",
)
  .withInput(withConventionSchema)
  .withDeps<Deps>()
  .build(async ({ inputParams: { convention }, uow, deps }) => {
    const [agencyWithRights] = await uow.agencyRepository.getByIds([
      convention.agencyId,
    ]);

    if (!agencyWithRights)
      throw errors.agency.notFound({ agencyId: convention.agencyId });

    const agency = await agencyWithRightToAgencyDto(uow, agencyWithRights);

    const conventionBeneficiaryAdvisor =
      convention.signatories.beneficiary.federatedIdentity?.payload?.advisor;

    const recipientsRoleAndEmail: EmailAndRole[] = uniqBy(
      (recipient) => recipient.email,
      [
        ...Object.values(convention.signatories).map((signatory) => ({
          role: signatory.role,
          email: signatory.email,
          phone: signatory.phone,
        })),
        ...(convention.signatories.establishmentRepresentative.email !==
        convention.establishmentTutor.email
          ? [
              {
                role: convention.establishmentTutor.role,
                email: convention.establishmentTutor.email,
                phone: convention.establishmentTutor.phone,
              },
            ]
          : []),
        ...agency.counsellorEmails.map<EmailAndRole>((counsellorEmail) => ({
          role: "counsellor",
          email: counsellorEmail,
          phone: undefined,
        })),
        ...(conventionBeneficiaryAdvisor
          ? [
              {
                email: conventionBeneficiaryAdvisor.email,
                role: "validator",
                phone: undefined,
              } satisfies EmailAndRole,
            ]
          : []),
      ],
    );

    const now = deps.timeGateway.now();

    const makeManageConventionLink = ({
      role,
      email,
    }: {
      role: ConventionRole;
      email: Email;
    }): AbsoluteUrl =>
      isConventionActorRole(role)
        ? deps.generateOtpLinkUrl({
            purpose: "manageConvention",
            subject: {
              conventionId: convention.id,
              role,
              emailHash: makeEmailHash(email),
            },
            now,
          })
        : makeRouteAbsoluteUrl({
            route: frontRoutes.manageConventionConnectedUser({
              conventionId: convention.id,
              loginPersona: loginPersonaByConventionRole(role),
              email,
            }),
            baseUrl: deps.config.immersionFacileBaseUrl,
          });

    await executeInSequence(
      recipientsRoleAndEmail.map<TemplatedEmail>(({ email, role, phone }) => ({
        kind: "VALIDATED_CONVENTION_FINAL_CONFIRMATION",
        recipients: [email],
        params: {
          convention,
          agencyLogoUrl: agency.logoUrl ?? undefined,
          agencyName: agency.name,
          manageConventionLink: makeManageConventionLink({ email, role }),
          recipientEmail: email,
          recipientPhoneNumber: phone,
        },
      })),
      (templatedContent) =>
        deps.saveNotificationAndRelatedEvent(uow, {
          kind: "email",
          templatedContent,
          followedIds: {
            conventionId: convention.id,
            agencyId: convention.agencyId,
            establishmentSiret: convention.siret,
          },
        }),
    );
  });
