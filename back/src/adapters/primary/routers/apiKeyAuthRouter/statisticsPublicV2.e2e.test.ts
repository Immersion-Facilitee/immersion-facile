import { displayRouteName, errors, expectHttpResponseToEqual } from "shared";
import type { HttpClient } from "shared-routes";
import { createSupertestSharedClient } from "shared-routes/supertest";
import {
  ApiConsumerBuilder,
  authorizedUnJeuneUneSolutionApiConsumer,
} from "../../../../domains/core/api-consumer/adapters/InMemoryApiConsumerRepository";
import { fakeEstablishmentStatsResponse } from "../../../../domains/core/statistics/adapters/InMemoryStatisticQueries";
import type { InMemoryUnitOfWork } from "../../../../domains/core/unit-of-work/adapters/createInMemoryUow";
import { buildTestApp } from "../../../../utils/buildTestApp";
import {
  type PublicApiV2StatisticsRoutes,
  publicApiV2StatisticsRoutes,
} from "./publicApiV2.routes";

describe("Statistics routes", () => {
  let httpClient: HttpClient<PublicApiV2StatisticsRoutes>;
  let uow: InMemoryUnitOfWork;
  let authToken: string;
  let invalidRightToken: string;

  const consumerWithoutStatisticsRight = new ApiConsumerBuilder()
    .withId("consumer-without-statistics-right-id")
    .withRights({
      statistics: { kinds: [], scope: "no-scope", subscriptions: [] },
    })
    .build();

  beforeEach(async () => {
    const { request, inMemoryUow, generateApiConsumerJwt } =
      await buildTestApp();
    uow = inMemoryUow;
    uow.apiConsumerRepository.consumers = [
      authorizedUnJeuneUneSolutionApiConsumer,
      consumerWithoutStatisticsRight,
    ];
    authToken = generateApiConsumerJwt({
      id: authorizedUnJeuneUneSolutionApiConsumer.id,
      version: 1,
    });
    invalidRightToken = generateApiConsumerJwt({
      id: consumerWithoutStatisticsRight.id,
      version: 1,
    });
    httpClient = createSupertestSharedClient(
      publicApiV2StatisticsRoutes,
      request,
    );
  });

  describe(`${displayRouteName(
    publicApiV2StatisticsRoutes.getEstablishmentStats,
  )} gets establishments stats`, () => {
    it("401 - when wrong token is provided", async () => {
      const response = await httpClient.getEstablishmentStats({
        headers: {
          authorization: "wrong-token",
        },
        queryParams: {
          page: 1,
          perPage: 100,
        },
      });

      expectHttpResponseToEqual(response, {
        status: 401,
        body: { message: "incorrect Jwt", status: 401 },
      });
    });

    it("200 - gets paginated stats for establishments", async () => {
      const response = await httpClient.getEstablishmentStats({
        headers: { authorization: authToken },
        queryParams: {
          page: 1,
          perPage: 100,
        },
      });

      expectHttpResponseToEqual(response, {
        status: 200,
        body: fakeEstablishmentStatsResponse,
      });
    });
  });

  describe(`${displayRouteName(
    publicApiV2StatisticsRoutes.getEstablishmentStatBySiret,
  )} gets stats of an establishment`, () => {
    const establishmentStat = fakeEstablishmentStatsResponse.data[0];

    it("401 - when wrong token is provided", async () => {
      const response = await httpClient.getEstablishmentStatBySiret({
        headers: { authorization: "wrong-token" },
        urlParams: { siret: establishmentStat.siret },
      });

      expectHttpResponseToEqual(response, {
        status: 401,
        body: { message: "incorrect Jwt", status: 401 },
      });
    });

    it("400 - when siret is invalid", async () => {
      const response = await httpClient.getEstablishmentStatBySiret({
        headers: { authorization: authToken },
        urlParams: { siret: "not-a-siret" },
      });

      expectHttpResponseToEqual(response, {
        status: 400,
        body: {
          status: 400,
          message:
            "Schema validation failed in usecase GetEstablishmentStatBySiret for element with id not-a-siret. See issues for details.",
          issues: ["siret : SIRET doit être composé de 14 chiffres"],
        },
      });
    });

    it("403 - when api consumer has invalid right", async () => {
      const response = await httpClient.getEstablishmentStatBySiret({
        headers: { authorization: invalidRightToken },
        urlParams: { siret: establishmentStat.siret },
      });

      expectHttpResponseToEqual(response, {
        status: 403,
        body: {
          status: 403,
          message: errors.apiConsumer.notEnoughPrivilege().message,
        },
      });
    });

    it("404 - when there are no stats for this siret", async () => {
      const siret = "12345678901234";

      const response = await httpClient.getEstablishmentStatBySiret({
        headers: { authorization: authToken },
        urlParams: { siret },
      });

      expectHttpResponseToEqual(response, {
        status: 404,
        body: {
          status: 404,
          message: errors.establishment.notFound({ siret }).message,
        },
      });
    });

    it("200 - gets the stats of the establishment", async () => {
      uow.statisticQueries.establishmentStatBySiret = establishmentStat;

      const response = await httpClient.getEstablishmentStatBySiret({
        headers: { authorization: authToken },
        urlParams: { siret: establishmentStat.siret },
      });

      expectHttpResponseToEqual(response, {
        status: 200,
        body: establishmentStat,
      });
    });
  });
});
