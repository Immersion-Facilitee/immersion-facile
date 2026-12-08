import type { HttpClientOptions } from "shared-routes/validations";
import { createLogger } from "../../utils/logger";
import { redactSecrets } from "../../utils/redactSecrets";

const logger = createLogger(__filename);

type Input = {
  body?: unknown;
  queryParams?: unknown;
  urlParams?: unknown;
};

export type LogInputCbOnSuccess = (input: Input) => Input;

type LogPartnerResponses = (params: {
  partnerName: string;
  logInputCbOnSuccess?: LogInputCbOnSuccess;
}) => HttpClientOptions["onResponseSideEffect"];
export const logPartnerResponses: LogPartnerResponses =
  ({ partnerName, logInputCbOnSuccess }) =>
  ({ response, route, durationInMs, input }) => {
    const common = {
      partnerName: partnerName,
      route: {
        method: route.method,
        url: route.url,
      },
      durationInMs,
    };

    if (response.status >= 200 && response.status < 400) {
      logger.info({
        partnerApiCall: {
          ...common,
          response: {
            kind: "success",
            status: response.status,
            ...(logInputCbOnSuccess
              ? { input: logInputCbOnSuccess(input) }
              : {}),
          },
        },
      });
    } else {
      logger.error({
        partnerApiCall: {
          ...common,
          response: {
            kind: "failure",
            status: response.status,
            input: {
              body: redactSecrets(input.body),
              queryParams: redactSecrets(input.queryParams),
              urlParams: redactSecrets(input.urlParams),
            },
            headers: response.headers,
            body:
              typeof response.body === "string"
                ? // Limit body log in case of HTML content instead of JSON content
                  // Scaling truncate the json log if too long without having valid json
                  // Datadog does not have the log
                  response.body.slice(0, 2000)
                : response.body,
          },
        },
      });
    }
  };
