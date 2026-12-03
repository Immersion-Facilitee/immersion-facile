import type { HttpClientOptions } from "shared-routes/validations";
import { createLogger } from "../../utils/logger";

const logger = createLogger(__filename);

type Input = {
  body?: unknown;
  queryParams?: unknown;
  urlParams?: unknown;
};

export type LogInputCb = (input: Input) => Input;

type LogPartnerResponses = (params: {
  partnerName: string;
  redactLogInput?: LogInputCb;
  redactLogInputOnFailure?: LogInputCb;
}) => HttpClientOptions["onResponseSideEffect"];
export const logPartnerResponses: LogPartnerResponses =
  ({ partnerName, redactLogInput, redactLogInputOnFailure }) =>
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
            ...(redactLogInput ? { input: redactLogInput(input) } : {}),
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
            input: redactLogInputOnFailure
              ? redactLogInputOnFailure(input)
              : input,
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
