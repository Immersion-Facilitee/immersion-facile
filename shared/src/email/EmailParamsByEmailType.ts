import type { AbsoluteUrl } from "../AbsoluteUrl";
import type {
  DelegationAgencyKind,
  DelegationConventionReminderKind,
} from "../agency/agency.dto";
import type { ArchivedConventionRequestId } from "../archivedConventionRequest/archivedConventionRequest.dto";
import type {
  AssessmentCreator,
  AssessmentDtoCompleted,
  AssessmentDtoPartiallyCompleted,
} from "../assessment/assessment.dto";
import type { OtpCode } from "../auth/otpChallenge/otpChallenge.dto";
import type {
  ConventionDto,
  ConventionId,
  ImmersionObjective,
  InternshipKind,
  Renewed,
} from "../convention/convention.dto";
import type { ConventionDraftId } from "../convention/conventionDraftId";
import type {
  ContactLevelOfEducation,
  DiscussionExchangeForbiddenParams,
  DiscussionKind,
  ImmersionDuration,
  immersionDurationLabels,
} from "../discussion/discussion.dto";
import type {
  BusinessAddress,
  BusinessName,
} from "../establishment/establishment.dto";
import type { EstablishmentUserRightStatus } from "../formEstablishment/FormEstablishment.dto";
import type { PhoneNumber } from "../phone/phone.dto";
import type { AgencyRole, EstablishmentRole } from "../role/role.dto";
import type { AppellationLabel } from "../romeAndAppellationDtos/romeAndAppellation.dto";
import type { SiretDto } from "../siret/siret";
import type { Firstname, Lastname } from "../user/user.dto";
import type { DateString, DateTimeIsoString } from "../utils/date";
import type { Email } from "./email.dto";

export type UserParamsForMail = {
  agencyName: string;
  isNotifiedByEmail: boolean;
  roles: AgencyRole[];
  firstName: string;
  lastName: string;
  email: Email;
};

export type LinkRenewalParams = {
  conventionId?: ConventionId;
  internshipKind?: InternshipKind;
  link: string;
};

export type EmailParamsByEmailType = {
  AGENCY_ADMIN_NEW_USERS_TO_REVIEW_NOTIFICATION: {
    firstName: string;
    lastName: string;
    immersionBaseUrl: AbsoluteUrl;
    agencies: {
      agencyName: string;
      numberOfUsersToReview: number;
    }[];
  };
  AGENCY_DELEGATION_CONTACT_INFORMATION: {
    delegationProviderMail: string;
  };
  AGENCY_DELEGATION_CONVENTION_EXPIRED: {
    agencyName: string;
    delegationAgencyName: string;
    delegationAgencyKind: DelegationAgencyKind | null;
  };
  AGENCY_DELEGATION_CONVENTION_EXPIRING_SOON: {
    agencyName: string;
    delegationEndDate: DateString;
    delegationAgencyName: string;
    reminderKind: Extract<
      DelegationConventionReminderKind,
      "threeMonthsBefore" | "oneMonthBefore"
    >;
  };
  AGENCY_FIRST_REMINDER: {
    manageConventionLink: string;
    agencyName: string;
    agencyReferentName: string | undefined;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    conventionId: ConventionId;
    businessName: string;
    dateStart: string;
    dateEnd: string;
  };
  AGENCY_HAS_BEEN_PUT_ON_HOLD: { agencyName: string };
  AGENCY_LAST_REMINDER: {
    manageConventionLink: string;
    agencyReferentName: string | undefined;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    conventionId: ConventionId;
  };
  AGENCY_OF_TYPE_OTHER_ADDED: {
    agencyName: string;
    agencyLogoUrl: AbsoluteUrl | undefined;
  };
  AGENCY_REGISTRATION_REQUEST_CONFIRMATION: {
    immersionBaseUrl: AbsoluteUrl;
    agencies: {
      agencyName: string;
      adminEmails: Email[];
    }[];
  };
  ARCHIVED_CONVENTION_REQUEST_RECEIVED: {
    archivedConventionRequestId: ArchivedConventionRequestId;
  };
  AGENCY_WAS_ACTIVATED: {
    agencyName: string;
    agencyLogoUrl: AbsoluteUrl | undefined;
    agencyReferdToName: string | undefined;
    agencyDashboardUrl: AbsoluteUrl;
    refersToOtherAgency: boolean;
  };
  AGENCY_WAS_REJECTED: {
    agencyName: string;
    statusJustification: string;
  };
  AGENCY_CLOSED_FOR_INACTIVITY: {
    agencyName: string;
    numberOfMonthsWithoutConvention: number;
  };
  AGENCY_INACTIVITY_WARNING: {
    agencyName: string;
  };
  AGENCY_WITH_REFERS_TO_ACTIVATED: {
    nameOfAgencyRefering: string;
    refersToAgencyName: string;
    agencyLogoUrl: AbsoluteUrl | undefined;
    validatorEmails: string[];
  };
  ASSESSMENT_BENEFICIARY_NOTIFICATION: {
    conventionId: ConventionId;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    internshipKind: InternshipKind;
    establishmentTutorEmail: Email;
  };
  ASSESSMENT_NEEDS_SIGNATURE_BENEFICIARY_NOTIFICATION: {
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    internshipKind: InternshipKind;
    assessmentSignatureLink: string;
    conventionId: ConventionId;
    createdBy?: AssessmentCreator;
    recipientEmail: Email;
    recipientPhoneNumber: PhoneNumber;
  };
  ASSESSMENT_CREATED_BENEFICIARY_NOTIFICATION: {
    internshipKind: InternshipKind;
    conventionId: ConventionId;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    assessmentDocumentLink: string;
    recipientEmail: Email;
    recipientPhoneNumber: PhoneNumber;
  };
  ASSESSMENT_CREATED_ESTABLISHMENT_NOTIFICATION: {
    recipientFullName: string;
    beneficiaryFullName: string;
    businessName: string;
    linkToAssessment: AbsoluteUrl;
    internshipKind: InternshipKind;
    recipientEmail: Email;
    recipientPhoneNumber: PhoneNumber;
  };
  ASSESSMENT_CREATED_WITH_STATUS_COMPLETED_AGENCY_NOTIFICATION: {
    agencyReferentName: string | undefined;
    immersionObjective: ImmersionObjective | undefined;
    conventionId: ConventionId;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    conventionDateEnd: DateString;
    internshipKind: InternshipKind;
    assessment: AssessmentDtoCompleted | AssessmentDtoPartiallyCompleted;
    immersionAppellationLabel: string;
    numberOfHoursMade: string;
    manageConventionLink: string;
  };
  ASSESSMENT_CREATED_WITH_STATUS_DID_NOT_SHOW_AGENCY_NOTIFICATION: {
    agencyReferentName: string | undefined;
    immersionObjective: ImmersionObjective | undefined;
    conventionId: ConventionId;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    internshipKind: InternshipKind;
    immersionAppellationLabel: string;
  };
  ASSESSMENT_ESTABLISHMENT_NOTIFICATION: {
    agencyLogoUrl: AbsoluteUrl | undefined;
    assessmentCreationLink: string;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    conventionId: ConventionId;
    establishmentTutorName: string;
    internshipKind: InternshipKind;
    recipientEmail: Email;
    recipientPhoneNumber: PhoneNumber;
  };
  ASSESSMENT_ESTABLISHMENT_REMINDER: {
    assessmentCreationLink: string;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    establishmentTutorFirstName: string;
    establishmentTutorLastName: string;
    conventionId: ConventionId;
    internshipKind: InternshipKind;
    recipientEmail: Email;
    recipientPhoneNumber: PhoneNumber;
  };
  ASSESSMENT_DELETED_ESTABLISHMENT_NOTIFICATION: {
    assessmentCreationLink: string;
    beneficiaryName: string;
    establishmentTutorName: string;
    justification: string;
    internshipKind: InternshipKind;
    recipientEmail: Email;
    recipientPhoneNumber: PhoneNumber;
  };
  ASSESSMENT_DELETED_BENEFICIARY_NOTIFICATION: {
    beneficiaryName: string;
    conventionId: ConventionId;
    internshipKind: InternshipKind;
  };
  CANCELLED_CONVENTION_NOTIFICATION: {
    agencyName: string;
    agencyLogoUrl: AbsoluteUrl | undefined;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    conventionId: ConventionId;
    immersionProfession: string;
    internshipKind: InternshipKind;
    signature: string;
    dateEnd: string;
    dateStart: string;
    justification: string;
  };
  CONTACT_BY_EMAIL_CANDIDATE_CONFIRMATION: {
    kind: DiscussionKind;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    beneficiaryDashboardUrl: AbsoluteUrl;
  };
  CONTACT_BY_EMAIL_REQUEST_MINISTAGE: {
    appellationLabel: AppellationLabel;
    businessAddress: BusinessAddress;
    businessName: BusinessName;
    contactFirstName?: Firstname;
    contactLastName?: Lastname;
    discussionUrl: AbsoluteUrl;
    levelOfEducation: ContactLevelOfEducation;
    potentialBeneficiaryDatePreferences: string;
    potentialBeneficiaryFirstName: Firstname;
    potentialBeneficiaryLastName: Lastname;
    potentialBeneficiaryPhone: PhoneNumber;
  };
  CONTACT_BY_EMAIL_REQUEST_IMMERSION: {
    appellationLabel: AppellationLabel;
    businessAddress: BusinessAddress;
    businessName: BusinessName;
    contactFirstName?: Firstname;
    contactLastName?: Lastname;
    discussionUrl: AbsoluteUrl;
    immersionObjective: ImmersionObjective | undefined;
    potentialBeneficiaryDatePreferences: string;
    potentialBeneficiaryDurationPreferences: (typeof immersionDurationLabels)[ImmersionDuration];
    potentialBeneficiaryExperienceAdditionalInformation: string;
    potentialBeneficiaryFirstName: Firstname;
    potentialBeneficiaryLastName: Lastname;
    potentialBeneficiaryMotivation: string;
    potentialBeneficiaryPhone: PhoneNumber;
    potentialBeneficiaryResumeLink: string | undefined;
  };
  CONTACT_BY_PHONE_INSTRUCTIONS: {
    businessName: string;
    contactFirstName?: string;
    contactLastName?: string;
    contactPhone: string;
    kind: DiscussionKind;
    potentialBeneficiaryFirstName: string;
    potentialBeneficiaryLastName: string;
  };
  CONTACT_IN_PERSON_INSTRUCTIONS: {
    businessName: string;
    contactFirstName?: string;
    contactLastName?: string;
    welcomeAddress: string;
    kind: DiscussionKind;
    potentialBeneficiaryFirstName: string;
    potentialBeneficiaryLastName: string;
  };
  CONVENTION_SUMMARY_NOTIFICATION_TO_AGENCY: {
    agencyName: string;
    conventionsToManage: number;
    conventionsToReview: number;
    newConventions: number;
    validatedConventions: number;
    validatedConventionsPeriodLabel: string;
    domain: string;
  };
  CONVENTION_TRANSFERRED_AGENCY_NOTIFICATION: {
    previousAgencyName: string;
    justification: string;
    manageConventionLink: string;
    conventionId: ConventionId;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    beneficiaryEmail: string;
    beneficiaryPhone: string;
    internshipKind: InternshipKind;
  };
  CONVENTION_TRANSFERRED_SIGNATORY_NOTIFICATION: {
    internshipKind: InternshipKind;
    immersionProfession: string;
    previousAgencyName: string;
    newAgencyName: string;
    agencyAddress: string;
    businessName: string;
    justification: string;
    manageConventionLink: AbsoluteUrl;
    conventionId: ConventionId;
  };
  DEMO_EMAIL_COMPONENTS: {
    internshipKind: InternshipKind;
    agencyLogoUrl: AbsoluteUrl | undefined;
    demoUrl: AbsoluteUrl;
  };
  DEPRECATED_CONVENTION_NOTIFICATION: {
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    conventionId: ConventionId;
    deprecationReason: string;
    dateEnd: string;
    dateStart: string;
    immersionProfession: string;
    internshipKind: InternshipKind;
  };
  DISCUSSION_BENEFICIARY_FOLLOW_UP: {
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    contactFirstName: string;
    contactLastName: string;
    contactJob: string | undefined;
    contactPhone: string;
  };
  DISCUSSION_DEPRECATED_NOTIFICATION_BENEFICIARY: {
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    discussionCreatedAt: string;
    searchPageUrl: string;
  };
  DISCUSSION_DEPRECATED_NOTIFICATION_ESTABLISHMENT: {
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    discussionCreatedAt: string;
    establishmentDashboardUrl: AbsoluteUrl;
  };
  DISCUSSION_EXCHANGE: {
    subject: string;
    htmlContent: string;
  };
  DISCUSSION_EXCHANGE_FORBIDDEN: DiscussionExchangeForbiddenParams;
  ESTABLISHMENT_CONTACT_REQUEST_REMINDER: {
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    beneficiaryReplyToEmail: string;
    appellationLabel: AppellationLabel;
    domain: string;
    mode: "3days" | "7days";
  };
  ESTABLISHMENT_BANNED_NOTIFICATION_TO_ESTABLISHMENT_USERS: {
    businessName: string;
    siret: SiretDto;
  };
  ESTABLISHMENT_BANNED_NOTIFICATION_TO_BENEFICIARY: {
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    immersionBaseUrl: AbsoluteUrl;
  };
  ESTABLISHMENT_DELETED_NOTIFICATION_TO_BENEFICIARY: {
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    discussionCreatedAt: string;
    searchPageUrl: string;
  };
  ESTABLISHMENT_BANNED_NOTIFICATION_TO_VALIDATOR_AND_PREVALIDATOR: {
    conventionId: ConventionId;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    immersionBaseUrl: AbsoluteUrl;
  };
  ESTABLISHMENT_DELETED: {
    businessName: string;
    siret: SiretDto;
    businessAddresses: string[];
  };
  ESTABLISHMENT_LEAD_REMINDER: {
    businessName: string;
    registerEstablishmentShortLink: string;
    unsubscribeToEmailShortLink: string;
  };
  ESTABLISHMENT_USER_RIGHTS_ADDED: {
    businessName: string;
    firstName: string;
    lastName: string;
    triggeredByUserFirstName: string;
    triggeredByUserLastName: string;
    role: EstablishmentRole;
    immersionBaseUrl: AbsoluteUrl;
  };
  ESTABLISHMENT_USER_RIGHTS_UPDATED: {
    businessName: string;
    firstName: string;
    lastName: string;
    triggeredByUserFirstName: string;
    triggeredByUserLastName: string;
    updatedRole: EstablishmentRole;
  };
  ESTABLISHMENT_USER_RIGHTS_STATUS_UPDATED: {
    businessName: string;
    firstName: string;
    lastName: string;
    triggeredByUserFirstName: string;
    triggeredByUserLastName: string;
    updatedStatus:
      | Extract<EstablishmentUserRightStatus, "ACCEPTED">
      | "REJECTED";
    immersionBaseUrl: AbsoluteUrl;
  };
  IC_USER_REGISTRATION_TO_AGENCY_REJECTED: {
    agencyName: string;
    justification: string;
  };
  IC_USER_RIGHTS_HAS_CHANGED: UserParamsForMail;
  LOGIN_BY_EMAIL_REQUESTED: {
    expiresAt: DateTimeIsoString;
    fullname?: string;
    loginLink: AbsoluteUrl;
  };
  LINK_RENEWAL: LinkRenewalParams;
  MAGIC_LINK_RENEWAL: LinkRenewalParams;
  NEW_CONVENTION_CONFIRMATION_REQUEST_SIGNATURE: {
    agencyLogoUrl: AbsoluteUrl | undefined;
    beneficiaryName: string;
    conventionId: ConventionId;
    internshipKind: InternshipKind;
    conventionSignatureLink: AbsoluteUrl;
    signatoryEmail: string;
    signatoryName: string;
    signatoryPhoneNumber: string;
    renewed?: Renewed;
  };
  NEW_CONVENTION_CONFIRMATION_REQUEST_SIGNATURE_AFTER_MODIFICATION: {
    agencyLogoUrl: AbsoluteUrl | undefined;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    conventionId: ConventionId;
    conventionSignatureLink: AbsoluteUrl;
    internshipKind: InternshipKind;
    justification: string;
    signatoryFirstName: string;
    signatoryLastName: string;
  };
  NEW_ESTABLISHMENT_CREATED_CONTACT_CONFIRMATION: {
    businessName: string;
    businessAddresses: string[];
    appelationLabels: string[];
  };
  POLE_EMPLOI_ADVISOR_ON_CONVENTION_FULLY_SIGNED: {
    advisorFirstName: string;
    advisorLastName: string;
    agencyLogoUrl: AbsoluteUrl | undefined;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    beneficiaryEmail: string;
    businessName: string;
    conventionId: ConventionId;
    dateEnd: string;
    dateStart: string;
    immersionAddress: string;
    manageConventionLink: string;
  };
  REJECTED_CONVENTION_NOTIFICATION: {
    agencyName: string;
    agencyLogoUrl: AbsoluteUrl | undefined;
    beneficiaryFirstName: string;
    beneficiaryLastName: string;
    businessName: string;
    conventionId: ConventionId;
    immersionProfession: string;
    internshipKind: InternshipKind;
    rejectionReason: string;
    signature: string;
  };
  REQUEST_OTP_CODE: {
    otpCode: OtpCode;
  };
  SHARE_CONVENTION_DRAFT_RECIPIENT: {
    internshipKind: InternshipKind;
    additionalDetails: string | undefined;
    conventionFormUrl: string;
    conventionDraftId: ConventionDraftId;
  };
  SHARE_CONVENTION_DRAFT_SENDER: {
    internshipKind: InternshipKind;
    conventionFormUrl: string;
    conventionDraftId: ConventionDraftId;
  };
  SIGNEE_HAS_SIGNED_CONVENTION: {
    agencyLogoUrl: AbsoluteUrl | undefined;
    conventionId: ConventionId;
    manageConventionLink: AbsoluteUrl;
    internshipKind: InternshipKind;
    signedAt: string;
    agencyName: string;
  };
  ESTABLISHMENT_REENGAGEMENT_SUGGESTION: {
    businessName: string;
  };
  TEST_EMAIL: {
    input1: string;
    input2: string;
    url: AbsoluteUrl;
  };
  VALIDATED_CONVENTION_FINAL_CONFIRMATION: {
    convention: ConventionDto;
    agencyName: string;
    agencyLogoUrl: AbsoluteUrl | undefined;
    manageConventionLink: AbsoluteUrl;
    recipientEmail: Email;
    recipientPhoneNumber: PhoneNumber | undefined;
  };
  ACCOUNT_DELETION_WARNING: {
    fullName: string;
    deletionDate: string;
    loginUrl: AbsoluteUrl;
  };
  WARN_DISCUSSION_DELIVERY_FAILED: {
    recipientsInEmailInError: string[];
    errorMessage: string;
  };
  ESTABLISHMENT_USER_RIGHT_IS_PENDING: {
    establishmentDashboardUrl: AbsoluteUrl;
    adminFirstName: string | undefined;
    adminLastName: string | undefined;
    pendingUserFirstName: string | undefined;
    pendingUserLastName: string | undefined;
    pendingUserRole: EstablishmentRole;
    pendingUserEmail: Email;
  };
};
