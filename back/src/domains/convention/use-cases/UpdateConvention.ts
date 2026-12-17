import {
  allModifierRoles,
  type ConnectedUserDomainJwtPayload,
  type ConventionDomainJwtPayload,
  type ConventionDto,
  type ConventionStatus,
  errors,
  type InternshipKind,
  isSignatoryRole,
  isStillSignatoryOnUpdatedConvention,
  type Signatories,
  statusTransitionConfigs,
  type TriggeredBy,
  updateConventionRequestSchema,
  type WithConventionIdLegacy,
} from "shared";
import { throwErrorIfConventionStatusNotAllowed } from "../../../utils/convention";
import { throwIfNotAuthorizedForRole } from "../../connected-users/helpers/authorization.helper";
import type { CreateNewEvent } from "../../core/events/ports/EventBus";
import { rejectsSiretIfNotAnOpenCompany } from "../../core/sirene/helpers/rejectsSiretIfNotAnOpenCompany";
import type { SiretGateway } from "../../core/sirene/ports/SiretGateway";
import type { TimeGateway } from "../../core/time-gateway/ports/TimeGateway";
import { useCaseBuilder } from "../../core/useCaseBuilder";
import {
  extractUserRolesOnConventionFromJwtPayload,
  retrieveConventionWithAgency,
  signConvention,
  throwIfConventionArchivedAndUserIsNotAdmin,
} from "../entities/Convention";

export type UpdateConvention = ReturnType<typeof makeUpdateConvention>;

export const makeUpdateConvention = useCaseBuilder("UpdateConvention")
  .withInput(updateConventionRequestSchema)
  .withOutput<WithConventionIdLegacy>()
  .withCurrentUser<ConventionDomainJwtPayload | ConnectedUserDomainJwtPayload>()
  .withDeps<{
    timeGateway: TimeGateway;
    createNewEvent: CreateNewEvent;
    siretGateway: SiretGateway;
  }>()
  .build(
    async ({
      inputParams: { convention },
      uow,
      deps,
      currentUser: jwtPayload,
    }) => {
      if (!jwtPayload) throw errors.user.unauthorized();

      const { agency, convention: conventionFromRepo } =
        await retrieveConventionWithAgency(uow, convention.id);

      await throwIfNotAuthorizedForRole({
        uow,
        convention: conventionFromRepo,
        agencyWithUserRights: agency,
        authorizedRoles: [...allModifierRoles],
        errorToThrow: errors.convention.updateForbidden({ id: convention.id }),
        jwtPayload,
        isPeAdvisorAllowed: true,
        isValidatorOfAgencyRefersToAllowed:
          conventionFromRepo.status !== "ACCEPTED_BY_COUNSELLOR",
      });

      const now = deps.timeGateway.now();
      await throwIfConventionArchivedAndUserIsNotAdmin({
        convention: conventionFromRepo,
        now,
        jwtPayload,
        uow,
      });

      const minimalValidStatus: ConventionStatus = "READY_TO_SIGN";

      throwErrorIfConventionStatusNotAllowed(
        convention.status,
        [minimalValidStatus],
        errors.convention.updateBadStatusInParams({ id: convention.id }),
      );

      const isTransitionAllowed = statusTransitionConfigs[
        minimalValidStatus
      ].validInitialStatuses.includes(conventionFromRepo.status);

      if (!isTransitionAllowed)
        throw errors.convention.updateBadStatusInRepo({
          id: conventionFromRepo.id,
          status: conventionFromRepo.status,
        });

      if (convention.updatedAt !== conventionFromRepo.updatedAt) {
        throw errors.convention.conventionGotUpdatedWhileUpdating();
      }

      if (convention.siret !== conventionFromRepo.siret)
        await rejectsSiretIfNotAnOpenCompany(
          {
            uow,
            siretGateway: deps.siretGateway,
            timeGateway: deps.timeGateway,
          },
          convention.siret,
        );

      const userRolesOnConvention =
        await extractUserRolesOnConventionFromJwtPayload(
          jwtPayload,
          uow,
          conventionFromRepo,
        );

      const signatoryRole = userRolesOnConvention.find(isSignatoryRole);
      const signatoryRoleToSignWith =
        signatoryRole &&
        isStillSignatoryOnUpdatedConvention({
          signatoryRole,
          initialConvention: conventionFromRepo,
          updatedConvention: convention,
        })
          ? signatoryRole
          : undefined;
      const conventionWithSignatoriesSignedAtAndDateApprovalCleared: ConventionDto =
        convention.internshipKind === "immersion"
          ? {
              ...convention,
              dateApproval: undefined,
              validators: undefined,
              signatories: clearSignedAtForAllSignatories(
                convention.signatories,
              ),
            }
          : {
              ...convention,
              dateApproval: undefined,
              validators: undefined,
              signatories: clearSignedAtForAllSignatories(
                convention.signatories,
              ),
            };

      const triggeredBy: TriggeredBy =
        "userId" in jwtPayload
          ? {
              kind: "connected-user",
              userId: jwtPayload.userId,
            }
          : {
              kind: "convention-magic-link",
              role: jwtPayload.role,
            };

      if (signatoryRoleToSignWith) {
        const signedConvention = await signConvention({
          uow,
          convention: conventionWithSignatoriesSignedAtAndDateApprovalCleared,
          now: now.toISOString(),
          role: signatoryRoleToSignWith,
        });

        await uow.conventionRepository.update(signedConvention);
        await uow.outboxRepository.save(
          deps.createNewEvent({
            topic: "ConventionModifiedAndSigned",
            payload: {
              convention: signedConvention,
              triggeredBy,
            },
          }),
        );
      } else {
        await uow.conventionRepository.update(
          conventionWithSignatoriesSignedAtAndDateApprovalCleared,
        );
        await uow.outboxRepository.save(
          deps.createNewEvent({
            topic: "ConventionSubmittedAfterModification",
            payload: {
              convention:
                conventionWithSignatoriesSignedAtAndDateApprovalCleared,
              triggeredBy,
            },
          }),
        );
      }

      return { id: conventionFromRepo.id };
    },
  );

const clearSignedAtForAllSignatories = <T extends InternshipKind>(
  signatories: Signatories<T>,
): Signatories<T> => ({
  beneficiary: {
    ...signatories.beneficiary,
    signedAt: undefined,
  },
  beneficiaryCurrentEmployer: signatories.beneficiaryCurrentEmployer && {
    ...signatories.beneficiaryCurrentEmployer,
    signedAt: undefined,
  },
  establishmentRepresentative: {
    ...signatories.establishmentRepresentative,
    signedAt: undefined,
  },
  beneficiaryRepresentative: signatories.beneficiaryRepresentative && {
    ...signatories.beneficiaryRepresentative,
    signedAt: undefined,
  },
});
