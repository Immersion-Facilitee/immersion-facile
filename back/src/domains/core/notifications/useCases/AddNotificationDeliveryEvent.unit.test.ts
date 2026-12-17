import { type EmailNotification, expectToEqual } from "shared";
import { CustomTimeGateway } from "../../time-gateway/adapters/CustomTimeGateway";
import {
  createInMemoryUow,
  type InMemoryUnitOfWork,
} from "../../unit-of-work/adapters/createInMemoryUow";
import { InMemoryUowPerformer } from "../../unit-of-work/adapters/InMemoryUowPerformer";
import {
  type AddNotificationDeliveryEvent,
  makeAddNotificationDeliveryEvent,
} from "./AddNotificationDeliveryEvent";

describe("AddNotificationDeliveryEvent", () => {
  const now = new Date("2026-12-17T10:00:00.000Z");
  const emailNotification: EmailNotification = {
    id: "11111111-1111-4111-9111-111111111111",
    kind: "email",
    createdAt: "2026-12-17T09:59:00.000Z",
    followedIds: {},
    templatedContent: {
      kind: "TEST_EMAIL",
      recipients: ["bob@mail.com"],
      params: { input1: "", input2: "", url: "http://" },
    },
    state: {
      status: "accepted",
      occurredAt: "2026-12-17T09:59:01.000Z",
      messageIds: ["<message-id@smtp-relay.mailin.fr>"],
    },
  };

  let uow: InMemoryUnitOfWork;
  let addNotificationDeliveryEvent: AddNotificationDeliveryEvent;

  beforeEach(() => {
    uow = createInMemoryUow();
    uow.notificationRepository.notifications = [emailNotification];
    addNotificationDeliveryEvent = makeAddNotificationDeliveryEvent({
      uowPerformer: new InMemoryUowPerformer(uow),
      deps: { timeGateway: new CustomTimeGateway(now) },
    });
  });

  it("adds the delivery event to the email notification", async () => {
    await addNotificationDeliveryEvent.execute({
      notificationId: emailNotification.id,
      event: {
        type: "hard-bounce",
        recipient: "bob@mail.com",
        occurredAt: "2026-12-17T09:59:30.000Z",
        reason: "Unknown user",
      },
    });

    expectToEqual(uow.notificationRepository.notifications, [
      {
        ...emailNotification,
        deliveryEvents: [
          {
            type: "hard-bounce",
            recipient: "bob@mail.com",
            occurredAt: "2026-12-17T09:59:30.000Z",
            reason: "Unknown user",
          },
        ],
      },
    ]);
  });

  it("dates the delivery event now when Brevo gives no date", async () => {
    await addNotificationDeliveryEvent.execute({
      notificationId: emailNotification.id,
      event: { type: "delivered", recipient: "bob@mail.com" },
    });

    expectToEqual(uow.notificationRepository.notifications, [
      {
        ...emailNotification,
        deliveryEvents: [
          {
            type: "delivered",
            recipient: "bob@mail.com",
            occurredAt: now.toISOString(),
          },
        ],
      },
    ]);
  });

  it("ignores the event when no notification matches", async () => {
    await addNotificationDeliveryEvent.execute({
      notificationId: "99999999-9999-4999-9999-999999999999",
      event: { type: "delivered", recipient: "bob@mail.com" },
    });

    expectToEqual(uow.notificationRepository.notifications, [
      emailNotification,
    ]);
  });
});
