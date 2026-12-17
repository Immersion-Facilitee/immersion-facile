import { z } from "zod";
import type { ZodSchemaWithInputMatchingOutput } from "../zodUtils";
import type { BrevoEmailWebhookBody } from "./brevoDeliveryWebhook.dto";

export const brevoEmailWebhookBodySchema: ZodSchemaWithInputMatchingOutput<BrevoEmailWebhookBody> =
  z.object({
    event: z.string(),
    email: z.string(),
    "X-Mailin-custom": z.string().nullish(),
    ts_event: z.union([z.number(), z.string()]).nullish(),
    reason: z.string().nullish(),
  });
