import { keys } from "ramda";
import {
  type AgencyModifierRole,
  type AgencyWithUsersRights,
  type AssessmentCreatorRole,
  type AssessmentDto,
  allowedRolesToCreateAssessment,
  assessmentDtoSchema,
  type ConventionDto,
  type ConventionRelatedJwtPayload,
  calculateTotalImmersionHoursBetweenDateComplex,
  type Email,
  type EmailHash,
  errors,
  ForbiddenError,
  getConventionManageAllowedRolesForConnectedUser,
  getDisplayedBusinessName,
  type Role,
  type TriggeredBy,
  type User,
} from "shared";
import { throwForbiddenIfNotAllowedForAssessments } from "../../../utils/assessment";
import { makeEmailHash } from "../../../utils/jwt";
import { getUserWithRights } from "../../connected-users/helpers/userRights.helper";
import type { CreateNewEvent } from "../../core/events/ports/EventBus";
import type { TimeGateway } from "../../core/time-gateway/ports/TimeGateway";
import type { UnitOfWork } from "../../core/unit-of-work/ports/UnitOfWork";
import { useCaseBuilder } from "../../core/useCaseBuilder";
import {
  type AssessmentEntity,
  type AssessmentEntityCreator,
  createAssessmentEntity,
} from "../entities/AssessmentEntity";
import {
  retrieveConventionWithAgency,
  throwIfConventionArchivedAndUserIsNotAdmin,
} from "../entities/Convention";

type CreateAssessmentDeps = {
  createNewEvent: CreateNewEvent;
  timeGateway: TimeGateway;
};

export type CreateAssessment = ReturnType<typeof makeCreateAssessment>;
export const makeCreateAssessment = useCaseBuilder("CreateAssessment")
  .withInput<AssessmentDto>(assessmentDtoSchema)
  .withOutput<void>()
  .withCurrentUser<ConventionRelatedJwtPayload | undefined>()
  .withDeps<CreateAssessmentDeps>()
  .build(
    async ({
      inputParams: assessment,
      uow,
      deps,
      currentUser: conventionJwtPayload,
    }) => {
      if (!conventionJwtPayload)
        throw new ForbiddenError("No magic link provided");

      const { agency, convention } = await retrieveConventionWithAgency(
        uow,
        assessment.conventionId,
      );

      await throwForbiddenIfNotAllowedForAssessments({
        mode: "CreateAssessment",
        convention,
        jwtPayload: conventionJwtPayload,
        uow,
      });

      await throwIfConventionArchivedAndUserIsNotAdmin({
        convention,
        now: deps.timeGateway.now(),
        jwtPayload: conventionJwtPayload,
        uow,
      });

      if (
        assessment.status === "PARTIALLY_COMPLETED" &&
        assessment.lastDayOfPresence &&
        (new Date(assessment.lastDayOfPresence) <
          new Date(convention.dateStart) ||
          new Date(assessment.lastDayOfPresence) > new Date(convention.dateEnd))
      ) {
        throw errors.assessment.lastDayOfPresenceNotInConventionRange();
      }

      if (
        assessment.endedWithAJob === true &&
        convention.dateStart > assessment.contractStartDate
      )
        throw errors.assessment.contractStartDateBeforeImmersionStart({
          immersionDateStart: convention.dateStart,
        });

      const scheduledHours = calculateTotalImmersionHoursBetweenDateComplex({
        complexSchedule: convention.schedule.complexSchedule,
        dateStart: convention.dateStart,
        dateEnd:
          assessment.status === "PARTIALLY_COMPLETED"
            ? (assessment.lastDayOfPresence ?? convention.dateEnd)
            : convention.dateEnd,
      });

      if (
        assessment.status === "PARTIALLY_COMPLETED" &&
        assessment.numberOfMissedHours > scheduledHours
      )
        throw errors.assessment.numberOfMissedHoursExceedsScheduled();

      const createdBy = await getAssessmentCreator({
        uow,
        convention,
        agency,
        conventionJwtPayload,
      });
      const { email: _email, ...createdByWithoutEmail } = createdBy;
      const assessmentWithCreator: AssessmentDto = {
        ...assessment,
        createdBy: createdByWithoutEmail,
      };
      const assessmentEntity = await createAssessmentEntityIfNotExist(
        uow,
        convention,
        assessmentWithCreator,
        createdBy.email,
      );

      const triggeredBy: TriggeredBy =
        "role" in conventionJwtPayload
          ? {
              kind: "convention-magic-link",
              role: conventionJwtPayload.role,
            }
          : {
              kind: "connected-user",
              userId: conventionJwtPayload.userId,
            };
      await uow.assessmentRepository.save(assessmentEntity);
      await uow.outboxRepository.save(
        deps.createNewEvent({
          topic: "AssessmentCreated",
          payload: {
            convention,
            assessment: assessmentWithCreator,
            triggeredBy,
          },
        }),
      );
    },
  );

const createAssessmentEntityIfNotExist = async (
  uow: UnitOfWork,
  convention: ConventionDto,
  assessment: AssessmentDto,
  creatorEmail: Email,
): Promise<AssessmentEntity> => {
  const existingAssessmentEntity =
    await uow.assessmentRepository.getByConventionId(convention.id);

  if (existingAssessmentEntity)
    throw errors.assessment.alreadyExist(convention.id);

  return createAssessmentEntity({ assessment, convention, creatorEmail });
};

const getAssessmentCreator = async ({
  uow,
  convention,
  agency,
  conventionJwtPayload,
}: {
  uow: UnitOfWork;
  convention: ConventionDto;
  agency: AgencyWithUsersRights;
  conventionJwtPayload: ConventionRelatedJwtPayload;
}): Promise<AssessmentEntityCreator> => {
  if (!("role" in conventionJwtPayload)) {
    const user = await getUserWithRights(uow, conventionJwtPayload.userId);
    const role = toAssessmentCreatorRole(
      getConventionManageAllowedRolesForConnectedUser(convention, user),
    );
    return {
      role,
      email: user.email,
      firstName:
        role === "establishment-tutor"
          ? convention.establishmentTutor.firstName
          : user.firstName,
      lastName:
        role === "establishment-tutor"
          ? convention.establishmentTutor.lastName
          : user.lastName,
      organizationName: toAssessmentCreatorOrganizationName({
        role,
        convention,
        agency,
      }),
    };
  }

  const role = toAssessmentCreatorRole([conventionJwtPayload.role]);
  const organizationName = toAssessmentCreatorOrganizationName({
    role,
    convention,
    agency,
  });

  if (role === "establishment-tutor") {
    const { email, firstName, lastName } = convention.establishmentTutor;
    return {
      role,
      email,
      firstName,
      lastName,
      organizationName,
    };
  }

  return {
    role,
    ...toAssessmentCreatorIdentity(
      await getAgencyUserMatchingEmailHash({
        uow,
        agency,
        role,
        emailHash: conventionJwtPayload.emailHash,
      }),
    ),
    organizationName,
  };
};

const toAssessmentCreatorIdentity = ({
  email,
  firstName,
  lastName,
}: User): Omit<AssessmentEntityCreator, "role" | "organizationName"> => ({
  email,
  firstName,
  lastName,
});

const toAssessmentCreatorOrganizationName = ({
  role,
  convention,
  agency,
}: {
  role: AssessmentCreatorRole;
  convention: ConventionDto;
  agency: AgencyWithUsersRights;
}): string => {
  if (role === "establishment-tutor")
    return getDisplayedBusinessName(convention);
  if (role === "validator") return agency.refersToAgencyName ?? agency.name;
  return agency.name;
};

const getAgencyUserMatchingEmailHash = async ({
  uow,
  agency,
  role,
  emailHash,
}: {
  uow: UnitOfWork;
  agency: AgencyWithUsersRights;
  role: AgencyModifierRole;
  emailHash: EmailHash;
}): Promise<User> => {
  const agencyUserIdsWithRole = keys(agency.usersRights).filter((userId) =>
    agency.usersRights[userId]?.roles.includes(role),
  );
  const agencyUsersWithRole = await uow.userRepository.getByIds(
    agencyUserIdsWithRole,
  );
  const agencyUser = agencyUsersWithRole.find(
    (user) => makeEmailHash(user.email) === emailHash,
  );
  if (!agencyUser) throw errors.assessment.forbidden("CreateAssessment");
  return agencyUser;
};

const toAssessmentCreatorRole = (
  rolesOnConvention: Role[],
): AssessmentCreatorRole => {
  const creatorRole = allowedRolesToCreateAssessment.find((role) =>
    rolesOnConvention.includes(role),
  );
  if (creatorRole) return creatorRole;
  if (rolesOnConvention.includes("establishment-representative"))
    return "establishment-tutor";
  throw errors.assessment.forbidden("CreateAssessment");
};
