import { z } from "zod";
import { conventionIdSchema } from "../../convention/convention.schema";
import { emailSchema } from "../../email/email.schema";
import { notificationKindSchema } from "../../notifications/notifications.schema";
import { phoneNumberSchema } from "../../phone/phone.schema";
import { conventionActorRoleSchema } from "../../role/role.schema";
import type { OtpDomainJwtPayload } from "../../tokens/payload.dto";
import { dateTimeIsoStringSchema } from "../../utils/date";
import {
  makeHardenedStringSchema,
  zStringMinLength1Max255,
} from "../../utils/string.schema";
import type { ZodSchemaWithInputMatchingOutput } from "../../zodUtils";
import {
  type ConnectedUserOtpRecipientCheck,
  type ConventionActorOtpSubject,
  type IsConnectedUserOtpRecipientQueryParams,
  type MaskedOtpRecipients,
  OTP_CODE_LENGTH,
  type OtpChallenge,
  type OtpChallengeId,
  type OtpChallengePurpose,
  type OtpCode,
  otpChallengePurposes,
  type RequestOtpChallengeDto,
  type VerifyOtpChallengeDto,
} from "./otpChallenge.dto";

export const otpChallengePurposeSchema: ZodSchemaWithInputMatchingOutput<OtpChallengePurpose> =
  z.enum(otpChallengePurposes);

const conventionActorOtpSubjectSchema: ZodSchemaWithInputMatchingOutput<ConventionActorOtpSubject> =
  z.object({
    conventionId: conventionIdSchema,
    role: conventionActorRoleSchema,
    emailHash: z.string(),
  });

export const otpChallengeSubjectSchema: ZodSchemaWithInputMatchingOutput<
  OtpChallenge["subject"]
> = conventionActorOtpSubjectSchema;

export const otpChallengeIdSchema: ZodSchemaWithInputMatchingOutput<OtpChallengeId> =
  zStringMinLength1Max255;

export const otpChallengeSchema: ZodSchemaWithInputMatchingOutput<OtpChallenge> =
  z.object({
    id: otpChallengeIdSchema,
    purpose: otpChallengePurposeSchema,
    subject: otpChallengeSubjectSchema,
    channel: notificationKindSchema,
    recipient: emailSchema.or(phoneNumberSchema),
    codeHash: zStringMinLength1Max255,
    attempts: z.number().min(0),
    expiresAt: dateTimeIsoStringSchema,
    usedAt: dateTimeIsoStringSchema.nullable(),
    revokedAt: dateTimeIsoStringSchema.nullable(),
    createdAt: dateTimeIsoStringSchema,
  });

export const maskedOtpRecipientsSchema: ZodSchemaWithInputMatchingOutput<MaskedOtpRecipients> =
  z.object({
    maskedEmail: zStringMinLength1Max255,
    maskedPhone: zStringMinLength1Max255.nullable(),
  });

export const requestOtpChallengeSchema: ZodSchemaWithInputMatchingOutput<RequestOtpChallengeDto> =
  z.object({
    channel: notificationKindSchema,
  });

export const otpCodeSchema: ZodSchemaWithInputMatchingOutput<OtpCode> =
  makeHardenedStringSchema({
    min: OTP_CODE_LENGTH,
    max: OTP_CODE_LENGTH,
    withRegExp: {
      regex: new RegExp(`^\\d{${OTP_CODE_LENGTH}}$`),
      message: `Le code doit contenir ${OTP_CODE_LENGTH} chiffres`,
    },
  });

export const verifyOtpChallengeSchema: ZodSchemaWithInputMatchingOutput<VerifyOtpChallengeDto> =
  z.object({
    otpCode: otpCodeSchema,
  });

export const otpDomainJwtPayloadSchema: ZodSchemaWithInputMatchingOutput<OtpDomainJwtPayload> =
  z.object({
    purpose: otpChallengePurposeSchema,
    subject: otpChallengeSubjectSchema,
  });

export const isConnectedUserOtpRecipientQueryParamsSchema: ZodSchemaWithInputMatchingOutput<IsConnectedUserOtpRecipientQueryParams> =
  z.object({
    emailHash: zStringMinLength1Max255,
  });

export const connectedUserOtpRecipientCheckSchema: ZodSchemaWithInputMatchingOutput<ConnectedUserOtpRecipientCheck> =
  z.object({
    isRecipient: z.boolean(),
  });
