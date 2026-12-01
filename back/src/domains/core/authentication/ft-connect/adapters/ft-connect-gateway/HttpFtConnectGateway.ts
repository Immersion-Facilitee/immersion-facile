import Bottleneck from "bottleneck";
import {
  type AbsoluteUrl,
  type DateString,
  errors,
  HTTP_STATUS,
  queryParamsAsString,
  TooManyRequestApiError,
  toInternationalPhoneNumber,
} from "shared";
import type { HttpClient } from "shared-routes";
import { ZodError } from "zod";
import type { OAuthConfig } from "../../../../../../config/bootstrap/appConfig";
import { UnhandledError } from "../../../../../../config/helpers/handleHttpJsonResponseError";
import { validateAndParseZodSchema } from "../../../../../../config/helpers/validateAndParseZodSchema";
import { isAxiosError } from "../../../../../../utils/axiosUtils";
import {
  createLogger,
  type LoggerParamsWithMessage,
  type OpacifiedLogger,
} from "../../../../../../utils/logger";
import { notifyErrorObjectToTeam } from "../../../../../../utils/notifyTeam";
import { scheduleWithBackpressure } from "../../../../../../utils/scheduleWithBackpressure";
import type {
  GetAccessTokenParams,
  GetAccessTokenResult,
  GetLoginUrlParams,
  GetLogoutUrlParams,
} from "../../../connected-user/port/OAuthGateway";
import type { AccessTokenDto } from "../../dto/AccessToken.dto";
import { ftconnectBeneficiaryBirthdateToIfBeneficiaryBirthdate } from "../../dto/FtConnect.dto";
import type { FtConnectAdvisorDto } from "../../dto/FtConnectAdvisor.dto";
import type { FtConnectUserDto } from "../../dto/FtConnectUserDto";
import { externalAccessTokenSchema } from "../../port/AccessToken.schema";
import type { FtConnectGateway } from "../../port/FtConnectGateway";
import type {
  ExternalFtConnectAdvisor,
  ExternalFtConnectOAuthGrantPayload,
  ExternalFtConnectUser,
  FtConnectHeaders,
} from "./ftConnectApi.dto";
import { ftConnectErrorStrategy } from "./ftConnectApi.error";
import {
  type FtConnectExternalRoutes,
  toAccessToken,
  toFtConnectAdvisorDto,
  toFtConnectUserDto,
} from "./ftConnectApi.routes";
import {
  externalFtConnectAdvisorsSchema,
  externalFtConnectBirthDateSchema,
  externalFtConnectContactDetailsSchema,
  externalFtConnectUserSchema,
  externalFtConnectUserStatutSchema,
} from "./ftConnectApi.schema";

const logger = createLogger(__filename);

type CounterType =
  | "getUserStatutInfo"
  | "getAdvisorsInfo"
  | "getUserInfo"
  | "getUserBirthDate"
  | "getUserContactDetails"
  | "exchangeCodeForAccessToken";

const counterApiKind = "ftConnect";
const makeFtConnectLogger = (
  logger: OpacifiedLogger,
  counterType: CounterType,
) => ({
  success: ({ message, ...rest }: LoggerParamsWithMessage) =>
    logger.info({
      ...rest,
      franceTravailGatewayStatus: "success",
      message: `${counterApiKind} - ${counterType} - ${message}`,
    }),
  total: ({ message, ...rest }: LoggerParamsWithMessage) =>
    logger.info({
      ...rest,
      franceTravailGatewayStatus: "total",
      message: `${counterApiKind} - ${counterType} - ${message}`,
    }),
  error: ({ message, ...rest }: LoggerParamsWithMessage) =>
    logger.error({
      ...rest,
      franceTravailGatewayStatus: "error",
      message: `${counterApiKind} - ${counterType} - ${message}`,
    }),
});

const getUserStatutInfoLogger = makeFtConnectLogger(
  logger,
  "getUserStatutInfo",
);

const getAdvisorsInfoLogger = makeFtConnectLogger(logger, "getAdvisorsInfo");

const getUserInfoLogger = makeFtConnectLogger(logger, "getUserInfo");

const getUserBirthDateLogger = makeFtConnectLogger(logger, "getUserBirthDate");

const getUserContactDetailsLogger = makeFtConnectLogger(
  logger,
  "getUserContactDetails",
);

const exchangeCodeForAccessTokenLogger = makeFtConnectLogger(
  logger,
  "exchangeCodeForAccessToken",
);

const rate_ms = 1250;
const ftConnectHighWater = 12;

// TODO GERER LE RETRY POUR L'ENSEMBLE DES APPELS FT
export class HttpFtConnectGateway implements FtConnectGateway {
  #limiter: Bottleneck;

  constructor(
    private httpClient: HttpClient<FtConnectExternalRoutes>,
    private ftConnectConfig: OAuthConfig,
    ftConnectMaxRequestsPerInterval: number,
    highWater = ftConnectHighWater,
  ) {
    this.#limiter = new Bottleneck({
      reservoir: ftConnectMaxRequestsPerInterval,
      reservoirRefreshInterval: rate_ms,
      reservoirRefreshAmount: ftConnectMaxRequestsPerInterval,
      maxConcurrent: 1,
      minTime: Math.ceil(rate_ms / ftConnectMaxRequestsPerInterval),
      highWater,
      strategy: Bottleneck.strategy.OVERFLOW,
    });
  }

  public async getLoginUrl({
    nonce,
    state,
  }: GetLoginUrlParams): Promise<AbsoluteUrl> {
    const queryParams = queryParamsAsString<ExternalFtConnectOAuthGrantPayload>(
      {
        response_type: "code",
        client_id: this.ftConnectConfig.clientId,
        realm: "/individu",
        redirect_uri: this.ftConnectConfig.immersionRedirectUri.afterLogin,
        scope: this.ftConnectConfig.scope,
        state,
        nonce,
      },
    );

    return `${this.ftConnectConfig.providerBaseUri}/connexion/oauth2/authorize?${queryParams}`;
  }

  public async getAccessToken(
    params: GetAccessTokenParams,
  ): Promise<GetAccessTokenResult> {
    const log = exchangeCodeForAccessTokenLogger;
    try {
      log.total({});
      const response = await scheduleWithBackpressure(
        this.#limiter,
        "France Travail Connect",
        () =>
          this.httpClient.exchangeCodeForAccessToken({
            body: queryParamsAsString({
              client_id: this.ftConnectConfig.clientId,
              client_secret: this.ftConnectConfig.clientSecret,
              code: params.code,
              grant_type: "authorization_code",
              redirect_uri:
                this.ftConnectConfig.immersionRedirectUri.afterLogin,
            }),
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
            },
          }),
      );
      if (response.status !== 200) {
        log.error({
          sharedRouteResponse: response,
          message: `exchangeCodeForAccessToken - Response status is ${response.status}`,
        });
        throw errors.auth.couldNotGetAccessToken({
          message: `exchangeCodeForAccessToken - Response status is ${response.status}`,
        });
      }
      const externalAccessToken = validateAndParseZodSchema({
        schemaName: "externalAccessTokenSchema",
        inputSchema: externalAccessTokenSchema,
        schemaParsingInput: response.body,
        logger,
      });
      log.success({});
      return toAccessToken(externalAccessToken);
    } catch (error) {
      errorChecker(
        error,
        (error) => {
          log.error({ error });
        },
        (payload) => notifyTeamOnNotError(payload),
      );
      return manageFtConnectError(error, "exchangeCodeForAccessToken", {
        authorization: params.code,
      });
    }
  }

  public async getUserAndAdvisors(accessToken: AccessTokenDto): Promise<
    | {
        user: FtConnectUserDto;
        advisors: FtConnectAdvisorDto[];
      }
    | undefined
  > {
    const headers: FtConnectHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${accessToken.value}`,
    };

    const externalFtUser = await this.#getUserInfo(headers);
    const externalFtBirthDate = await this.#getUserBirthDate(headers);
    const externalFtPhone = await this.#getUserContactPhone(headers);
    const isUserJobseeker = await this.#userIsJobseeker(
      headers,
      externalFtUser?.idIdentiteExterne,
    );

    return externalFtUser &&
      externalFtBirthDate &&
      externalFtPhone !== undefined
      ? {
          user: toFtConnectUserDto({
            ...externalFtUser,
            isUserJobseeker,
            birthdate: externalFtBirthDate,
            phone: externalFtPhone ?? undefined,
          }),
          advisors: (isUserJobseeker
            ? await this.#getAdvisorsInfo(headers)
            : []
          ).map(toFtConnectAdvisorDto),
        }
      : undefined;
  }

  public async getLogoutUrl({
    idToken,
    state: _,
  }: GetLogoutUrlParams): Promise<AbsoluteUrl> {
    const uri: AbsoluteUrl = `${this.ftConnectConfig.providerBaseUri}/compte/deconnexion`;
    const postLogoutRedirectUri =
      this.ftConnectConfig.immersionRedirectUri.afterLogout;

    return `${uri}?${queryParamsAsString({
      id_token_hint: idToken,
      redirect_uri: postLogoutRedirectUri,
    })}`;
  }

  async #userIsJobseeker(
    headers: FtConnectHeaders,
    ftExternalId: string | undefined,
  ): Promise<boolean> {
    const log = getUserStatutInfoLogger;
    try {
      log.total({ ftConnect: { ftExternalId } });
      const response = await scheduleWithBackpressure(
        this.#limiter,
        "France Travail Connect: getUserStatutInfo",
        () =>
          this.httpClient.getUserStatutInfo({
            headers,
          }),
      );
      if (response.status !== 200) {
        log.error({
          sharedRouteResponse: response,
          ftConnect: { ftExternalId },
          message: `getUserStatutInfo - Response status is ${response.status}.`,
        });
        return false;
      }
      const externalFtConnectStatut = externalFtConnectUserStatutSchema.parse(
        response.body,
      );
      const isJobSeeker = isJobSeekerFromStatus(
        externalFtConnectStatut.codeStatutIndividu,
      );
      log.success({ ftConnect: { ftExternalId, isJobSeeker } });
      return isJobSeeker;
    } catch (error) {
      errorChecker(
        error,
        (error) => {
          log.error({ error });
        },
        (payload) => notifyTeamOnNotError(payload),
      );
      return error instanceof ZodError
        ? false
        : manageFtConnectError(error, "getUserStatutInfo", {
            authorization: headers.Authorization,
          });
    }
  }

  async #getUserInfo(
    headers: FtConnectHeaders,
  ): Promise<ExternalFtConnectUser | undefined> {
    const log = getUserInfoLogger;
    try {
      log.total({});
      const response = await scheduleWithBackpressure(
        this.#limiter,
        "France Travail Connect",
        () =>
          this.httpClient.getUserInfo({
            headers,
          }),
      );
      if (response.status !== 200) {
        log.error({
          sharedRouteResponse: response,
          message: `getUserInfo - Response status is ${response.status}.`,
        });
        return undefined;
      }
      const externalFtConnectUser = externalFtConnectUserSchema.parse(
        response.body,
      );
      log.success({});
      return externalFtConnectUser;
    } catch (error) {
      errorChecker(
        error,
        (error) => {
          log.error({ error });
        },
        (payload) => notifyTeamOnNotError(payload),
      );
      if (error instanceof ZodError) return undefined;
      return manageFtConnectError(error, "getUserInfo", {
        authorization: headers.Authorization,
      });
    }
  }

  async #getUserBirthDate(
    headers: FtConnectHeaders,
  ): Promise<DateString | undefined> {
    const log = getUserBirthDateLogger;
    try {
      log.total({});
      const response = await scheduleWithBackpressure(
        this.#limiter,
        "France Travail Connect",
        () =>
          this.httpClient.getUserBirthDate({
            headers,
          }),
      );
      if (response.status !== 200) {
        log.error({
          sharedRouteResponse: response,
          message: `getUserBirthDate - Response status is ${response.status}.`,
        });
        return undefined;
      }
      const externalFtConnectBirthDate = externalFtConnectBirthDateSchema.parse(
        response.body,
      );
      log.success({});
      return ftconnectBeneficiaryBirthdateToIfBeneficiaryBirthdate(
        externalFtConnectBirthDate.dateDeNaissance,
      );
    } catch (error) {
      errorChecker(
        error,
        (error) => {
          log.error({ error });
        },
        (payload) => notifyTeamOnNotError(payload),
      );
      if (error instanceof ZodError) return undefined;

      return manageFtConnectError(error, "getUserBirthDate", {
        authorization: headers.Authorization,
      });
    }
  }

  async #getUserContactPhone(
    headers: FtConnectHeaders,
  ): Promise<string | null | undefined> {
    const log = getUserContactDetailsLogger;
    try {
      log.total({});
      const response = await scheduleWithBackpressure(
        this.#limiter,
        "France Travail Connect",
        () =>
          this.httpClient.getUserContactDetails({
            headers,
          }),
      );
      if (response.status !== 200) {
        log.error({
          sharedRouteResponse: response,
          message: `getUserContactDetails - Response status is ${response.status}.`,
        });
        return undefined;
      }
      const externalFtConnectContactDetails =
        externalFtConnectContactDetailsSchema.parse(response.body);
      log.success({});
      const phoneNumber =
        externalFtConnectContactDetails.telephone1 ??
        externalFtConnectContactDetails.telephone2;
      return phoneNumber ? toInternationalPhoneNumber(phoneNumber, "FR") : null;
    } catch (error) {
      errorChecker(
        error,
        (error) => {
          log.error({ error });
        },
        (payload) => notifyTeamOnNotError(payload),
      );
      if (error instanceof ZodError) return undefined;

      return manageFtConnectError(error, "getUserContactDetails", {
        authorization: headers.Authorization,
      });
    }
  }

  async #getAdvisorsInfo(
    headers: FtConnectHeaders,
  ): Promise<ExternalFtConnectAdvisor[]> {
    const log = getAdvisorsInfoLogger;
    try {
      log.total({});
      const response = await scheduleWithBackpressure(
        this.#limiter,
        "France Travail Connect",
        () =>
          this.httpClient.getAdvisorsInfo({
            headers,
          }),
      );
      if (response.status !== 200) {
        log.error({
          sharedRouteResponse: response,
          message: `getAdvisorsInfo - Response status is ${response.status}`,
        });
        return [];
      }
      const externalFtConnectAdvisors = externalFtConnectAdvisorsSchema.parse(
        response.body,
      );
      log.success({});
      return externalFtConnectAdvisors;
    } catch (error) {
      errorChecker(
        error,
        (error) => {
          log.error({ error });
        },
        (payload) => notifyTeamOnNotError(payload),
      );
      if (error instanceof ZodError) return [];
      if (isJobseekerButNoAdvisorsResponse(error)) {
        notifyErrorObjectToTeam({
          message: `isJobseekerButNoAdvisorsResponse for token: ${headers.Authorization}`,
          error,
        });
        return [];
      }
      return manageFtConnectError(error, "getAdvisorsInfo", {
        authorization: headers.Authorization,
      });
    }
  }
}

const manageFtConnectError = (
  error: unknown,
  routeName: keyof FtConnectExternalRoutes,
  context: Record<string, string>,
): never => {
  if (error instanceof TooManyRequestApiError) throw error;
  if (!(error instanceof Error))
    throw new UnhandledError(
      `Is not an error: ${JSON.stringify(error)}`,
      errors.generic.notAnError(),
    );
  if (isAxiosError(error)) {
    logger.error({
      message: `FT CONNECT ERROR - ${routeName}`,
      error,
    });
    const handledError = ftConnectErrorStrategy(error, routeName).get(true);
    if (handledError) throw handledError;
    throw new UnhandledError("Erreur axios non gérée", error);
  }
  throw new UnhandledError(
    `Non axios error - ${
      error.message
    } - routeName: ${routeName} - context: ${JSON.stringify(context)}`,
    error,
  );
};

const errorChecker = (
  error: unknown,
  cbOnError: (error: Error) => void,
  cbOnNotError: (stuff: unknown) => void,
): void => (error instanceof Error ? cbOnError(error) : cbOnNotError(error));

const notifyTeamOnNotError = (payload: unknown): Promise<void> =>
  notifyErrorObjectToTeam({
    message: "Should have been an error.",
    payload,
  });

const isJobSeekerFromStatus = (codeStatutIndividu: "0" | "1"): boolean =>
  codeStatutIndividu === "1";

/** Should not occur if FT apis respect contract => a jobseeker OAuth should have advisors */
const isJobseekerButNoAdvisorsResponse = (error: unknown) =>
  isAxiosError(error) &&
  error.response?.status === HTTP_STATUS.INTERNAL_SERVER_ERROR;
