export const brevoWebhookSecretHeaderName = "brevo-webhook-secret";

// documentation https://developers.brevo.com/docs/transactional-webhooks
export type BrevoEmailWebhookBody = {
  event: string;
  email: string;
  "X-Mailin-custom"?: string | null;
  ts_event?: number | string | null;
  reason?: string | null;
};
