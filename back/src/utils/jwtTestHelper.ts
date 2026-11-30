import {
  type ConnectedUserJwt,
  type ConnectedUserQueryParams,
  decodeURIWithParams,
  filterNotFalsy,
  frontRoutes,
  loginByEmailLinkDurationInMinutes,
  makeRouteAbsoluteUrl,
  ONE_SECOND_MS,
  oneMinuteInSeconds,
  queryParamsAsString,
  type WithAcquisitionQueryParams,
} from "shared";
import type {
  ConventionMagicLinkLifetime,
  GenerateConnectedUserLoginUrl,
  GenerateConventionMagicLinkRouteName,
  GenerateConventionMagicLinkUrl,
  GenerateEmailAuthCodeUrl,
  GenerateOtpLinkUrl,
} from "../config/bootstrap/magicLinkUrl";
import type { GenerateApiConsumerJwt } from "../domains/core/jwt";
import type { CreateConventionMagicLinkPayloadProperties } from "./jwt";

export const generateApiConsumerJwtTestFn: GenerateApiConsumerJwt = ({
  id,
  iat,
  version,
}) => `FAKE-API-CONSUMER-JWT-${id}-version-${version}-iat-${iat}`;

export const fakeGenerateMagicLinkUrlFn: GenerateConventionMagicLinkUrl = ({
  email,
  id,
  now,
  role,
  targetRoute,
  lifetime = "1Month",
  extraQueryParams = {},
}: CreateConventionMagicLinkPayloadProperties & {
  extraQueryParams?: WithAcquisitionQueryParams;
  targetRoute: GenerateConventionMagicLinkRouteName;
  lifetime?: ConventionMagicLinkLifetime;
}) => {
  const fakeJwt = [id, role, now.toISOString(), email, lifetime]
    .filter(filterNotFalsy)
    .join("/");

  return makeRouteAbsoluteUrl({
    route: frontRoutes[targetRoute]({
      ...extraQueryParams,
      jwt: fakeJwt,
    }),
    baseUrl: "http://fake-magic-link",
  });
};

export const fakeGenerateConnectedUserUrlFn: GenerateConnectedUserLoginUrl = ({
  user,
  ongoingOAuth,
}) => {
  const { uriWithoutParams, params } = decodeURIWithParams(
    ongoingOAuth.fromUri,
  );

  return `http://fake-connected-user${uriWithoutParams}?${queryParamsAsString<ConnectedUserQueryParams>(
    {
      ...params,
      token: `jwt-${user.id}` as ConnectedUserJwt,
      provider: ongoingOAuth.provider,
    },
  )}`;
};

export const fakeGenerateEmailAuthCodeUrlFn: GenerateEmailAuthCodeUrl = ({
  email,
  state,
  targetRoute,
  now,
}) => ({
  url: makeRouteAbsoluteUrl({
    route: frontRoutes[targetRoute]({
      code: "EmailAuthCodeJwt",
      email,
      state,
    }),
    baseUrl: "http://fake-connected-user",
  }),
  expiresAt: new Date(
    now.getTime() +
      loginByEmailLinkDurationInMinutes * oneMinuteInSeconds * ONE_SECOND_MS,
  ).toISOString(),
});

const fakeOtpRouteByPurpose = {
  manageConvention: frontRoutes.manageConvention,
  accessAssessment: frontRoutes.assessmentDocument,
  fillAssessment: frontRoutes.assessment,
} as const;

export const fakeGenerateOtpLinkUrlFn: GenerateOtpLinkUrl = ({
  purpose,
  subject,
  now,
}) =>
  makeRouteAbsoluteUrl({
    route: fakeOtpRouteByPurpose[purpose]({
      jwt: [
        purpose,
        subject.conventionId,
        subject.role,
        subject.emailHash,
        now.toISOString(),
      ].join("/"),
    }),
    baseUrl: "http://fake-otp-link",
  });
