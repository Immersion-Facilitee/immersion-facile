import { Router } from "express";
import { keys } from "ramda";
import {
  type ConventionStatus,
  defaultPageInPagination,
  defaultPerPageInApiPagination,
  errors,
  eventToRightName,
  isApiConsumerAllowed,
} from "shared";
import { createExpressSharedRouter } from "shared-routes/express";
import type { AppDependencies } from "../../../../config/bootstrap/createAppDependencies";
import { sendHttpResponse } from "../../../../config/helpers/sendHttpResponse";
import { getGenericAuthOrThrow } from "../../../../domains/core/authentication/connected-user/entities/user.helper";
import { conventionReadToConventionReadPublicV2 } from "../DtoAndSchemas/v2/input/ConventionReadPublicV2.dto";
import { getConventionsByFiltersV2ToDomain } from "../DtoAndSchemas/v2/input/GetConventionByFiltersQueriesV2.schema";
import {
  publicApiV2ConventionRoutes,
  publicApiV2StatisticsRoutes,
  publicApiV2WebhooksRoutes,
} from "./publicApiV2.routes";

export const createApiKeyAuthRouterV2 = (deps: AppDependencies) => {
  const v2ExpressRouter = Router({ mergeParams: true });

  const conventionV2Router = createExpressSharedRouter(
    publicApiV2ConventionRoutes,
    v2ExpressRouter,
  );

  const statisticsV2Router = createExpressSharedRouter(
    publicApiV2StatisticsRoutes,
    v2ExpressRouter,
  );

  const webhooksV2Router = createExpressSharedRouter(
    publicApiV2WebhooksRoutes,
    v2ExpressRouter,
  );

  conventionV2Router.getConventionById(deps.apiConsumerMiddleware, (req, res) =>
    sendHttpResponse(req, res, () => {
      if (
        !req.apiConsumer ||
        !isApiConsumerAllowed({
          apiConsumer: req.apiConsumer,
          rightName: "convention",
          consumerKind: "READ",
        })
      )
        throw errors.apiConsumer.forbidden();

      return deps.useCases.getConvention
        .execute(req.params, req.apiConsumer)
        .then(conventionReadToConventionReadPublicV2);
    }),
  );

  conventionV2Router.getConventions(deps.apiConsumerMiddleware, (req, res) =>
    sendHttpResponse(req, res, () => {
      if (
        !req.apiConsumer ||
        !isApiConsumerAllowed({
          apiConsumer: req.apiConsumer,
          rightName: "convention",
          consumerKind: "READ",
        })
      )
        throw errors.apiConsumer.forbidden();

      const getWithStatus = (): ConventionStatus[] | undefined => {
        if (Array.isArray(req.query.withStatuses))
          return req.query.withStatuses;
        if (typeof req.query.withStatuses === "string")
          return [req.query.withStatuses];
      };

      return deps.useCases.getConventionsForApiConsumer
        .execute(
          getConventionsByFiltersV2ToDomain({
            startDateGreater: req.query.startDateGreater,
            startDateLessOrEqual: req.query.startDateLessOrEqual,
            withStatuses: getWithStatus(),
          }),
          req.apiConsumer,
        )
        .then((conventions) =>
          conventions.map(conventionReadToConventionReadPublicV2),
        );
    }),
  );

  statisticsV2Router.getEstablishmentStats(
    deps.apiConsumerMiddleware,
    (req, res) =>
      sendHttpResponse(req, res, () =>
        deps.useCases.getEstablishmentStats.execute(
          {
            page: req.query.page ?? defaultPageInPagination,
            perPage: req.query.perPage ?? defaultPerPageInApiPagination,
          },
          getGenericAuthOrThrow(req.apiConsumer),
        ),
      ),
  );

  statisticsV2Router.getEstablishmentStatBySiret(
    deps.apiConsumerMiddleware,
    (req, res) =>
      sendHttpResponse(req, res, () =>
        deps.useCases.getEstablishmentStatBySiret.execute(
          { siret: req.params.siret },
          getGenericAuthOrThrow(req.apiConsumer),
        ),
      ),
  );

  webhooksV2Router.subscribeToWebhook(deps.apiConsumerMiddleware, (req, res) =>
    sendHttpResponse(req, res.status(201), () => {
      const rightNeeded = eventToRightName(req.body.subscribedEvent);
      if (
        !req.apiConsumer ||
        !isApiConsumerAllowed({
          apiConsumer: req.apiConsumer,
          rightName: rightNeeded,
          consumerKind: "SUBSCRIPTION",
        })
      )
        throw errors.apiConsumer.forbidden();

      return deps.useCases.subscribeToWebhook.execute(
        req.body,
        req.apiConsumer,
      );
    }),
  );

  webhooksV2Router.listActiveSubscriptions(
    deps.apiConsumerMiddleware,
    (req, res) =>
      sendHttpResponse(req, res.status(200), () => {
        const apiConsumer = req.apiConsumer;
        if (
          !apiConsumer ||
          (apiConsumer &&
            keys(apiConsumer.rights).filter((rightName) =>
              apiConsumer.rights[rightName].kinds.includes("SUBSCRIPTION"),
            ).length === 0)
        )
          throw errors.apiConsumer.forbidden();

        return deps.useCases.listActiveSubscriptions.execute(
          undefined,
          apiConsumer,
        );
      }),
  );

  webhooksV2Router.unsubscribeToWebhook(
    deps.apiConsumerMiddleware,
    (req, res) =>
      sendHttpResponse(req, res.status(204), () =>
        deps.useCases.deleteSubscription.execute(
          req.params.subscriptionId,
          getGenericAuthOrThrow(req.apiConsumer),
        ),
      ),
  );

  return v2ExpressRouter;
};
