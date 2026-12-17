import { type BrevoEmailWebhookBody, expectToEqual } from "shared";
import { brevoEmailWebhookBodyToDeliveryEvent } from "./brevoDeliveryWebhook";

describe("Brevo delivery webhook mapping", () => {
  const notificationId = "11111111-1111-4111-9111-111111111111";

  describe("email", () => {
    const hardBounceBody: BrevoEmailWebhookBody = {
      event: "hard_bounce",
      email: "bob@mail.com",
      "X-Mailin-custom": notificationId,
      ts_event: 1_797_500_000,
      reason: "Unknown user",
    };

    it("maps a hard bounce on the notification id sent in X-Mailin-custom", () => {
      expectToEqual(brevoEmailWebhookBodyToDeliveryEvent(hardBounceBody), {
        notificationId,
        event: {
          type: "hard-bounce",
          recipient: "bob@mail.com",
          occurredAt: "2026-12-17T09:33:20.000Z",
          reason: "Unknown user",
        },
      });
    });

    it("drops the reason of a delivered event and keeps occurredAt empty without timestamp", () => {
      expectToEqual(
        brevoEmailWebhookBodyToDeliveryEvent({
          event: "delivered",
          email: "bob@mail.com",
          "X-Mailin-custom": notificationId,
          reason: "sent",
        }),
        {
          notificationId,
          event: { type: "delivered", recipient: "bob@mail.com" },
        },
      );
    });

    it.each(["1e20", " ", 0])(
      "leaves occurredAt empty when ts_event is not a valid timestamp: %o",
      (tsEvent) => {
        expectToEqual(
          brevoEmailWebhookBodyToDeliveryEvent({
            ...hardBounceBody,
            ts_event: tsEvent,
          })?.event.occurredAt,
          undefined,
        );
      },
    );

    it.each([
      { ...hardBounceBody, event: "opened" },
      { ...hardBounceBody, event: "click" },
      { ...hardBounceBody, event: "request" },
      { ...hardBounceBody, "X-Mailin-custom": undefined },
      { ...hardBounceBody, "X-Mailin-custom": "not-a-notification-id" },
    ])(
      "ignores events which are not delivery events or not linked to a notification: %o",
      (body) => {
        expectToEqual(brevoEmailWebhookBodyToDeliveryEvent(body), null);
      },
    );
  });
});
