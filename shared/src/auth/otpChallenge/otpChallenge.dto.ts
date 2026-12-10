import type { ConventionId } from "../../convention/convention.dto";
import type { Email } from "../../email/email.dto";
import type { NotificationKind } from "../../notifications/notifications.dto";
import type { PhoneNumber } from "../../phone/phone.dto";
import type { ConventionActorRole } from "../../role/role.dto";
import type { Flavor } from "../../typeFlavors";
import type { DateTimeIsoString } from "../../utils/date";

export type OtpChallengeId = Flavor<string, "OtpChallengeId">;

export const OTP_CODE_LENGTH = 4;

export type OtpCode = Flavor<string, "OtpCode">;

export const otpChallengePurposes = [
  "manageConvention",
  "accessAssessment",
  "fillAssessment",
] as const;
export type OtpChallengePurpose = (typeof otpChallengePurposes)[number];

export type ConventionActorOtpSubject = {
  conventionId: ConventionId;
  role: ConventionActorRole;
  emailHash: string;
};

export type OtpChallengeSubjectByPurpose = {
  [K in OtpChallengePurpose]: {
    manageConvention: ConventionActorOtpSubject;
    accessAssessment: ConventionActorOtpSubject;
    fillAssessment: ConventionActorOtpSubject;
  }[K];
};

export type OtpChallenge<K extends OtpChallengePurpose = OtpChallengePurpose> =
  {
    [P in K]: {
      id: OtpChallengeId;
      purpose: P;
      subject: OtpChallengeSubjectByPurpose[P];
      channel: NotificationKind;
      recipient: Email | PhoneNumber;
      codeHash: string;
      attempts: number;
      expiresAt: DateTimeIsoString;
      usedAt: DateTimeIsoString | null;
      revokedAt: DateTimeIsoString | null;
      createdAt: DateTimeIsoString;
    };
  }[K];

export type MaskedOtpRecipients = {
  maskedEmail: string;
  maskedPhone: string | null;
};

export type RequestOtpChallengeDto = Pick<OtpChallenge, "channel">;

export type VerifyOtpChallengeDto = {
  otpCode: OtpCode;
};

export type IsConnectedUserOtpRecipientQueryParams = Pick<
  ConventionActorOtpSubject,
  "emailHash"
>;

export type ConnectedUserOtpRecipientCheck = {
  isRecipient: boolean;
};

export const otpPurposeLabelByPurposeKey: Record<OtpChallengePurpose, string> =
  {
    accessAssessment: "accéder à un bilan",
    manageConvention: "signer une convention",
    fillAssessment: "remplir un bilan",
  };
