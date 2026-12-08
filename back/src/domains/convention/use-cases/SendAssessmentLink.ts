import { addDays } from "date-fns";
import {
  type AbsoluteUrl,
  agencyModifierRoles,
  allSignatoryRoles,
  assessmentEmailSender,
  CONVENTION_MANUAL_REMINDER_COOLDOWN_IN_HOURS,
  type ConventionDto,
  type ConventionId,
  type ConventionRelatedJwtPayload,
  errors,
  formatHoursCooldownTimeRemaining,
  getFormattedFirstNameAndLastName,
  isWithinHoursCooldown,
  type NotificationKind,
  type SendAssessmentLinkRequestDto,
  sendAssessmentLinkRequestSchema,
  type UserId,
} from "shared";
import type { AppConfig } from "../../../config/bootstrap/appConfig";
import type { GenerateOtpLinkUrl } from "../../../config/bootstrap/magicLinkUrl";
import { throwErrorIfConventionStatusNotAllowed } from "../../../utils/convention";
import { makeEmailHash } from "../../../utils/jwt";
import { throwIfNotAuthorizedForRole } from "../../connected-users/helpers/authorization.helper";
import type { CreateNewEvent } from "../../core/events/ports/EventBus";
import type { SaveNotificationAndRelatedEvent } from "../../core/notifications/helpers/Notification";
import type { NotificationRepository } from "../../core/notifications/ports/NotificationRepository";
import type { ShortLinkIdGeneratorGateway } from "../../core/short-link/ports/ShortLinkIdGeneratorGateway";
import { makeShortLink } from "../../core/short-link/ShortLink";
import type { TimeGateway } from "../../core/time-gateway/ports/TimeGateway";
import type { UnitOfWork } from "../../core/unit-of-work/ports/UnitOfWork";
import { useCaseBuilder } from "../../core/useCaseBuilder";
import {
  retrieveConventionWithAgency,
  throwErrorIfPhoneNumberNotValid,
  throwIfConventionArchivedAndUserIsNotAdmin,
} from "../entities/Convention";

export type SendAssessmentLink = ReturnType<typeof makeSendAssessmentLink>;
export const makeSendAssessmentLink = useCaseBuilder("SendAssessmentLink")
  .withInput<SendAssessmentLinkRequestDto>(sendAssessmentLinkRequestSchema)
  .withOutput<void>()
  .withCurrentUser<ConventionRelatedJwtPayload>()
  .withDeps<{
    saveNotificationAndRelatedEvent: SaveNotificationAndRelatedEvent;
    generateOtpLinkUrl: GenerateOtpLinkUrl;
    timeGateway: TimeGateway;
    shortLinkIdGeneratorGateway: ShortLinkIdGeneratorGateway;
    config: AppConfig;
    createNewEvent: CreateNewEvent;
  }>()
  .build(async ({ inputParams, uow, deps, currentUser: jwtPayload }) => {
    const notificationKind = inputParams.notificationKind;
    const { agency, convention } = await retrieveConventionWithAgency(
      uow,
      inputParams.conventionId,
    );

    await throwIfNotAuthorizedForRole({
      uow,
      convention,
      agencyWithUserRights: agency,
      authorizedRoles: [
        ...agencyModifierRoles,
        ...allSignatoryRoles.filter(
          (role) => role !== "beneficiary-current-employer",
        ),
        "back-office",
      ],
      errorToThrow: errors.assessment.sendAssessmentLinkForbidden(),
      jwtPayload,
      isPeAdvisorAllowed: true,
      isValidatorOfAgencyRefersToAllowed: true,
    });

    await throwIfConventionArchivedAndUserIsNotAdmin({
      convention,
      now: deps.timeGateway.now(),
      jwtPayload,
      uow,
    });

    throwErrorIfConventionStatusNotAllowed(
      convention.status,
      ["ACCEPTED_BY_VALIDATOR"],
      errors.assessment.sendAssessmentLinkNotAllowedForStatus({
        status: convention.status,
      }),
    );

    throwErrorIfConventionEndInMoreThanOneDay(
      new Date(convention.dateEnd),
      deps.timeGateway.now(),
    );

    await throwErrorIfAssessmentAlreadyFullfilled(convention.id, uow);

    await throwErrorIfAssessmentLinkAlreadySent({
      timeGateway: deps.timeGateway,
      notificationKind,
      tutorEmail: convention.establishmentTutor.email,
      tutorPhoneNumber: convention.establishmentTutor.phone,
      notificationRepository: uow.notificationRepository,
      conventionId: convention.id,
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

    if (notificationKind === "sms") {
      const recipientPhone = convention.establishmentTutor.phone;
      throwErrorIfPhoneNumberNotValid({
        conventionId: convention.id,
        phone: recipientPhone,
        role: "establishment-tutor",
      });

      await sendSms({
        assessmentCreationLink,
        userId: "userId" in jwtPayload ? jwtPayload.userId : undefined,
        recipientPhone,
        uow,
        convention,
        ...deps,
      });
    }
    if (notificationKind === "email") {
      await sendEmail({
        assessmentCreationLink,
        uow,
        convention,
        ...deps,
      });
    }

    const event = deps.createNewEvent({
      topic: "AssessmentReminderManuallySent",
      payload: {
        convention,
        transport: notificationKind,
        triggeredBy:
          "userId" in jwtPayload
            ? {
                kind: "connected-user",
                userId: jwtPayload.userId,
              }
            : {
                kind: "convention-magic-link",
                role: jwtPayload.role,
              },
      },
    });

    await uow.outboxRepository.save(event);
  });

const throwErrorIfConventionEndInMoreThanOneDay = (
  conventionDateEnd: Date,
  today: Date,
) => {
  if (conventionDateEnd > addDays(today, 1)) {
    throw errors.assessment.conventionEndingInMoreThanOneDay();
  }
};

const throwErrorIfAssessmentAlreadyFullfilled = async (
  conventionId: ConventionId,
  uow: UnitOfWork,
) => {
  const assessment =
    await uow.assessmentRepository.getByConventionId(conventionId);

  if (assessment)
    throw errors.assessment.assessmentAlreadyFullfilled(conventionId);
};

const sendSms = async ({
  assessmentCreationLink,
  saveNotificationAndRelatedEvent,
  shortLinkIdGeneratorGateway,
  config,
  convention,
  uow,
  recipientPhone,
  userId,
}: {
  assessmentCreationLink: AbsoluteUrl;
  saveNotificationAndRelatedEvent: SaveNotificationAndRelatedEvent;
  shortLinkIdGeneratorGateway: ShortLinkIdGeneratorGateway;
  config: AppConfig;
  convention: ConventionDto;
  uow: UnitOfWork;
  recipientPhone: string;
  userId: UserId | undefined;
}) => {
  const shortLink = await makeShortLink({
    uow,
    shortLinkIdGeneratorGateway,
    config,
    longLink: assessmentCreationLink,
  });

  await saveNotificationAndRelatedEvent(uow, {
    kind: "sms",
    followedIds: {
      conventionId: convention.id,
      agencyId: convention.agencyId,
      establishmentSiret: convention.siret,
      userId: userId,
    },
    templatedContent: {
      recipientPhone,
      kind: "ReminderForAssessment",
      params: { shortLink: shortLink },
    },
  });
};

const sendEmail = async ({
  assessmentCreationLink,
  saveNotificationAndRelatedEvent,
  convention,
  uow,
}: {
  assessmentCreationLink: AbsoluteUrl;
  saveNotificationAndRelatedEvent: SaveNotificationAndRelatedEvent;
  convention: ConventionDto;
  uow: UnitOfWork;
}) => {
  await saveNotificationAndRelatedEvent(uow, {
    kind: "email",
    followedIds: {
      conventionId: convention.id,
      agencyId: convention.agencyId,
      establishmentSiret: convention.siret,
    },
    templatedContent: {
      kind: "ASSESSMENT_ESTABLISHMENT_NOTIFICATION",
      recipients: [convention.establishmentTutor.email],
      sender: assessmentEmailSender,
      params: {
        beneficiaryFirstName: getFormattedFirstNameAndLastName({
          firstName: convention.signatories.beneficiary.firstName,
        }),
        beneficiaryLastName: getFormattedFirstNameAndLastName({
          lastName: convention.signatories.beneficiary.lastName,
        }),
        conventionId: convention.id,
        establishmentTutorName: getFormattedFirstNameAndLastName({
          firstName: convention.establishmentTutor.firstName,
          lastName: convention.establishmentTutor.lastName,
        }),
        agencyLogoUrl: undefined,
        assessmentCreationLink,
        internshipKind: convention.internshipKind,
        recipientEmail: convention.establishmentTutor.email,
        recipientPhoneNumber: convention.establishmentTutor.phone,
      },
    },
  });
};

const throwErrorIfAssessmentLinkAlreadySent = async ({
  notificationRepository,
  timeGateway,
  notificationKind,
  conventionId,
  tutorEmail,
  tutorPhoneNumber,
}: {
  notificationRepository: NotificationRepository;
  timeGateway: TimeGateway;
  notificationKind: NotificationKind;
  conventionId: ConventionId;
  tutorEmail: string;
  tutorPhoneNumber: string;
}) => {
  const lastNotification =
    notificationKind === "sms"
      ? await notificationRepository.getLastSmsNotificationByFilter({
          smsKind: "ReminderForAssessment",
          conventionId,
          recipientPhoneNumber: tutorPhoneNumber,
        })
      : await notificationRepository.getLastEmailNotificationByFilter({
          emailKind: "ASSESSMENT_ESTABLISHMENT_NOTIFICATION",
          conventionId,
          recipientEmail: tutorEmail,
        });

  const lastNotificationCreatedAt =
    lastNotification && new Date(lastNotification.createdAt);

  if (
    lastNotificationCreatedAt &&
    isWithinHoursCooldown({
      lastActionAt: lastNotificationCreatedAt,
      minHours: CONVENTION_MANUAL_REMINDER_COOLDOWN_IN_HOURS,
      now: timeGateway.now(),
    })
  )
    throw errors.assessment.assessmentLinkAlreadySent({
      notificationKind,
      minHoursBetweenReminder: CONVENTION_MANUAL_REMINDER_COOLDOWN_IN_HOURS,
      timeRemaining: formatHoursCooldownTimeRemaining({
        lastActionAt: lastNotificationCreatedAt,
        minHours: CONVENTION_MANUAL_REMINDER_COOLDOWN_IN_HOURS,
        now: timeGateway.now(),
      }),
    });
};
