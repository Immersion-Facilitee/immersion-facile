import {
  type AssessmentCreator,
  type AssessmentDto,
  type ConventionDto,
  type ConventionStatus,
  calculateTotalImmersionHoursBetweenDateComplex,
  type Email,
  errors,
  isAssessmentDto,
  type LegacyAssessmentDto,
} from "shared";
import type { EntityFromDto } from "../../../utils/EntityFromDto";

export type AssessmentEntityCreator = AssessmentCreator & { email: Email };

export type AssessmentEntity = EntityFromDto<
  AssessmentDto | LegacyAssessmentDto,
  "Assessment"
> & {
  numberOfHoursActuallyMade: number | null;
  createdBy?: AssessmentEntityCreator;
};

export const acceptedConventionStatusesForAssessment: ConventionStatus[] = [
  "ACCEPTED_BY_VALIDATOR",
];

const calculateNumberOfHoursActuallyMade = (
  assessment: AssessmentDto,
  convention: ConventionDto,
): number => {
  if (assessment.status === "DID_NOT_SHOW") return 0;
  if (assessment.status === "COMPLETED") return convention.schedule.totalHours;

  return (
    calculateTotalImmersionHoursBetweenDateComplex({
      complexSchedule: convention.schedule.complexSchedule,
      dateStart: convention.dateStart,
      dateEnd: assessment.lastDayOfPresence ?? convention.dateEnd,
    }) - assessment.numberOfMissedHours
  );
};

export const toAssessmentEntity = ({
  assessment,
  numberOfHoursActuallyMade,
  creatorEmail,
}: {
  assessment: AssessmentDto | LegacyAssessmentDto;
  numberOfHoursActuallyMade: number | null;
  creatorEmail?: Email;
}): AssessmentEntity => {
  if (!isAssessmentDto(assessment))
    return {
      _entityName: "Assessment",
      ...assessment,
      numberOfHoursActuallyMade,
    };

  const { createdBy, ...assessmentFields } = assessment;

  return {
    _entityName: "Assessment",
    ...assessmentFields,
    numberOfHoursActuallyMade,
    ...(createdBy && creatorEmail
      ? { createdBy: { ...createdBy, email: creatorEmail } }
      : {}),
  };
};

export const createAssessmentEntity = ({
  assessment,
  convention,
  creatorEmail,
}: {
  assessment: AssessmentDto;
  convention: ConventionDto;
  creatorEmail: Email;
}): AssessmentEntity => {
  if (!acceptedConventionStatusesForAssessment.includes(convention.status))
    throw errors.assessment.badStatus(convention.status);

  const { createdBy, ...assessmentFields } = assessment;

  return {
    _entityName: "Assessment",
    ...assessmentFields,
    numberOfHoursActuallyMade: calculateNumberOfHoursActuallyMade(
      assessment,
      convention,
    ),
    ...(createdBy ? { createdBy: { ...createdBy, email: creatorEmail } } : {}),
  };
};

export const toAssessmentDto = (
  assessmentEntity: AssessmentEntity,
): AssessmentDto | LegacyAssessmentDto => {
  const {
    _entityName,
    numberOfHoursActuallyMade: _numberOfHoursActuallyMade,
    ...assessment
  } = assessmentEntity;

  if (!isAssessmentDto(assessment) || !assessment.createdBy) return assessment;

  const { email: _email, ...createdByWithoutEmail } = assessment.createdBy;
  return { ...assessment, createdBy: createdByWithoutEmail };
};

export const toNonLegacyAssessmentDto = (
  assessmentEntity: AssessmentEntity,
): AssessmentDto | undefined => {
  const assessment = toAssessmentDto(assessmentEntity);

  return isAssessmentDto(assessment) ? assessment : undefined;
};
