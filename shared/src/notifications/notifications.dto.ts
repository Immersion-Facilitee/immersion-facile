import type { AgencyId } from "../agency/agency.dto";
import type {
  ConventionId,
  WithConventionId,
} from "../convention/convention.dto";
import type { TemplatedEmail } from "../email/email";
import type { Email } from "../email/email.dto";
import type { SignatoryRole } from "../role/role.dto";
import type { SiretDto } from "../siret/siret";
import type { TemplatedSms } from "../sms/smsTemplateByName";
import type { Flavor } from "../typeFlavors";
import type { UserId } from "../user/user.dto";
import type { DateString, DateTimeIsoString } from "../utils/date";

export type NotificationId = Flavor<string, "NotificationId">;

export type NotificationKind = (typeof notificationKinds)[number];
export const notificationKinds = ["email", "sms"] as const;

type GenericNotification<K extends NotificationKind, TemplatedContent> = {
  kind: K;
  templatedContent: TemplatedContent;
};

export type NotificationContent =
  | GenericNotification<"email", TemplatedEmail>
  | GenericNotification<"sms", TemplatedSms>;

const _isAssignable = (kind: NotificationKind): NotificationContent["kind"] =>
  kind;

export type FollowedIds = {
  conventionId?: ConventionId;
  establishmentSiret?: SiretDto;
  agencyId?: AgencyId;
  userId?: UserId;
};

export type NotificationState =
  | {
      status: "to-be-send";
      occurredAt: DateTimeIsoString;
    }
  | {
      status: "accepted";
      occurredAt: DateTimeIsoString;
      messageIds: (string | number)[]; // Brevo messageIds for now
    }
  | NotificationErrored;

export type NotificationErrored = {
  status: "errored";
  occurredAt: DateTimeIsoString;
  httpStatus: number;
  message: string;
};

export type NotificationDeliveryEventType =
  (typeof notificationDeliveryEventTypes)[number];
export const notificationDeliveryEventTypes = [
  "delivered",
  "deferred",
  "soft-bounce",
  "hard-bounce",
  "blocked",
  "invalid-email",
  "spam",
  "unsubscribed",
] as const;

export type NotificationDeliveryEvent = {
  type: NotificationDeliveryEventType;
  recipient: Email;
  occurredAt: DateTimeIsoString;
  reason?: string;
};

export type NotificationCommonFields = {
  id: NotificationId;
  createdAt: DateString;
  followedIds: FollowedIds;
  state?: NotificationState;
};

export type Notification = NotificationCommonFields &
  (
    | (GenericNotification<"email", TemplatedEmail> & {
        deliveryEvents?: NotificationDeliveryEvent[];
      })
    | GenericNotification<"sms", TemplatedSms>
  );

export type SmsNotification = Extract<Notification, { kind: "sms" }>;
export type EmailNotification = Extract<Notification, { kind: "email" }>;

export type NotificationsByKind = {
  emails: EmailNotification[];
  sms: SmsNotification[];
};

export type SendSignatureLinkRequestDto = WithConventionId & {
  signatoryRole: SignatoryRole;
  notificationKind: NotificationKind;
};

export type SendAssessmentLinkRequestDto = WithConventionId & {
  notificationKind: NotificationKind;
};
