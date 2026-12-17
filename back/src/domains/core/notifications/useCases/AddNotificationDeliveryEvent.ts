import {
  type DateTimeIsoString,
  dateTimeIsoStringSchema,
  type NotificationDeliveryEvent,
  type NotificationId,
  notificationDeliveryEventTypeSchema,
  notificationIdSchema,
  type ZodSchemaWithInputMatchingOutput,
} from "shared";
import { z } from "zod";
import type { TimeGateway } from "../../time-gateway/ports/TimeGateway";
import { useCaseBuilder } from "../../useCaseBuilder";

export type AddNotificationDeliveryEventInput = {
  notificationId: NotificationId;
  event: Omit<NotificationDeliveryEvent, "occurredAt"> & {
    occurredAt?: DateTimeIsoString;
  };
};

const addNotificationDeliveryEventInputSchema: ZodSchemaWithInputMatchingOutput<AddNotificationDeliveryEventInput> =
  z.object({
    notificationId: notificationIdSchema,
    event: z.object({
      type: notificationDeliveryEventTypeSchema,
      recipient: z.string(),
      occurredAt: dateTimeIsoStringSchema.optional(),
      reason: z.string().optional(),
    }),
  });

export type AddNotificationDeliveryEvent = ReturnType<
  typeof makeAddNotificationDeliveryEvent
>;

export const makeAddNotificationDeliveryEvent = useCaseBuilder(
  "AddNotificationDeliveryEvent",
)
  .withInput(addNotificationDeliveryEventInputSchema)
  .withDeps<{ timeGateway: TimeGateway }>()
  .build(async ({ inputParams: { notificationId, event }, uow, deps }) =>
    uow.notificationRepository.addEmailDeliveryEvent({
      notificationId,
      event: {
        ...event,
        occurredAt: event.occurredAt ?? deps.timeGateway.now().toISOString(),
      },
    }),
  );
