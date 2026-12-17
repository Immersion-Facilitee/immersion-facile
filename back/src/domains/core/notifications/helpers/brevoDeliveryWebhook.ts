import {
  type BrevoEmailWebhookBody,
  type DateTimeIsoString,
  type NotificationDeliveryEventType,
  notificationIdSchema,
} from "shared";
import type { AddNotificationDeliveryEventInput } from "../useCases/AddNotificationDeliveryEvent";

const brevoEmailEventTypes = new Map<string, NotificationDeliveryEventType>([
  ["delivered", "delivered"],
  ["deferred", "deferred"],
  ["soft_bounce", "soft-bounce"],
  ["hard_bounce", "hard-bounce"],
  ["blocked", "blocked"],
  ["invalid_email", "invalid-email"],
  ["spam", "spam"],
  ["unsubscribed", "unsubscribed"],
]);

const toOccurredAt = (
  tsEvent: number | string | null | undefined,
): DateTimeIsoString | undefined => {
  const occurredAt = new Date(Number(tsEvent) * 1000);
  if (!tsEvent || Number(tsEvent) <= 0 || Number.isNaN(occurredAt.getTime()))
    return;
  return occurredAt.toISOString();
};

export const brevoEmailWebhookBodyToDeliveryEvent = (
  body: BrevoEmailWebhookBody,
): AddNotificationDeliveryEventInput | null => {
  const type = brevoEmailEventTypes.get(body.event);
  const notificationId = notificationIdSchema.safeParse(
    body["X-Mailin-custom"],
  );
  if (!type || !notificationId.success) return null;

  const occurredAt = toOccurredAt(body.ts_event);
  return {
    notificationId: notificationId.data,
    event: {
      type,
      recipient: body.email,
      ...(occurredAt ? { occurredAt } : {}),
      ...(type !== "delivered" && body.reason ? { reason: body.reason } : {}),
    },
  };
};
