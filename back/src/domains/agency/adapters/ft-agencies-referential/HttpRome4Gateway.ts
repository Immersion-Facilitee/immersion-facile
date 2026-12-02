import Bottleneck from "bottleneck";
import {
  type AbsoluteUrl,
  type AppellationDto,
  httpErrorSchema,
  type MacroCompetenceCode,
  type MacroCompetenceDto,
  macroCompetenceTypes,
  type RomeCode,
  type RomeDto,
  withAuthorizationHeaders,
} from "shared";
import { defineRoute, defineRoutes, type HttpClient } from "shared-routes";
import { z } from "zod";
import type { FranceTravailGateway } from "../../../convention/ports/FranceTravailGateway";
import {
  RetryableError,
  type RetryStrategy,
} from "../../../core/retry-strategy/ports/RetryStrategy";

export type AppellationWithShortLabel = AppellationDto & {
  romeCode: string;
  appellationLabelShort: string;
};

const macroCompetenceSchema = z.object({
  code: z.string(),
  libelle: z.string(),
  type: z.enum(macroCompetenceTypes),
});

interface Rome4Gateway {
  getAllRomes(): Promise<RomeDto[]>;
  getAllAppellations(): Promise<AppellationWithShortLabel[]>;
  getAllMacroCompetences(): Promise<MacroCompetenceDto[]>;
  getRomeCodesOfMacroCompetence(
    macroCompetenceCode: MacroCompetenceCode,
  ): Promise<RomeCode[]>;
}

type Rome4Routes = ReturnType<typeof makeRome4Routes>;
export const makeRome4Routes = (ftApiUrl: AbsoluteUrl) =>
  defineRoutes({
    getRomes: defineRoute({
      method: "get",
      url: `${ftApiUrl}/partenaire/rome-metiers/v1/metiers/metier?champs=code,libelle`,
      ...withAuthorizationHeaders,
      responses: {
        200: z.array(z.object({ code: z.string(), libelle: z.string() })),
      },
    }),
    getAppellations: defineRoute({
      method: "get",
      url: `${ftApiUrl}/partenaire/rome-metiers/v1/metiers/appellation?champs=code,libelle,libelleCourt,metier(code)`,
      ...withAuthorizationHeaders,
      responses: {
        200: z.array(
          z.object({
            code: z.string(),
            libelle: z.string(),
            libelleCourt: z.string(),
            metier: z.object({
              code: z.string(),
            }),
          }),
        ),
      },
    }),
    getMacroCompetences: defineRoute({
      method: "get",
      url: `${ftApiUrl}/partenaire/rome-competences/v1/competences/macro-competence`,
      ...withAuthorizationHeaders,
      responses: {
        200: z.array(macroCompetenceSchema),
      },
    }),
    getRomesByCompetence: defineRoute({
      method: "get",
      url: `${ftApiUrl}/partenaire/rome-metiers/v1/metiers/metier`,
      ...withAuthorizationHeaders,
      queryParamsSchema: z.object({
        "code-competence": z.string(),
        champs: z.literal("code"),
      }),
      responses: {
        200: z.array(z.object({ code: z.string() })),
        429: httpErrorSchema,
      },
    }),
  });

const makeRateLimitError = (): RetryableError =>
  new RetryableError(new Error("France Travail ROME API rate limit reached"));

export class HttpRome4Gateway implements Rome4Gateway {
  #limiter = new Bottleneck({ maxConcurrent: 1, minTime: 1200 });
  #httpClient: HttpClient<Rome4Routes>;
  #franceTravailGateway: FranceTravailGateway;
  #franceTravailClientId: string;
  #retryStrategy: RetryStrategy;

  constructor(
    httpClient: HttpClient<Rome4Routes>,
    franceTravailGateway: FranceTravailGateway,
    franceTravailClientId: string,
    retryStrategy: RetryStrategy,
  ) {
    this.#httpClient = httpClient;
    this.#franceTravailGateway = franceTravailGateway;
    this.#franceTravailClientId = franceTravailClientId;
    this.#retryStrategy = retryStrategy;
  }

  #getScope() {
    return `application_${this.#franceTravailClientId} api_rome-metiersv1 api_rome-competencesv1 nomenclatureRome`;
  }

  async #getAuthorizationHeaders(): Promise<{ authorization: string }> {
    const { access_token } = await this.#franceTravailGateway.getAccessToken(
      this.#getScope(),
    );
    return { authorization: `Bearer ${access_token}` };
  }

  public async getAllRomes(): Promise<RomeDto[]> {
    const headers = await this.#getAuthorizationHeaders();
    return this.#limiter
      .schedule(() => this.#httpClient.getRomes({ headers }))
      .then(({ body }) =>
        body.map(({ libelle, code }) => ({
          romeLabel: libelle,
          romeCode: code,
        })),
      );
  }

  public async getAllAppellations(): Promise<AppellationWithShortLabel[]> {
    const headers = await this.#getAuthorizationHeaders();
    return this.#limiter
      .schedule(() => this.#httpClient.getAppellations({ headers }))
      .then(({ body }) =>
        body.map(({ code, libelle, libelleCourt, metier }) => ({
          romeCode: metier.code,
          appellationCode: code,
          appellationLabel: libelle,
          appellationLabelShort: libelleCourt,
        })),
      );
  }

  public async getAllMacroCompetences(): Promise<MacroCompetenceDto[]> {
    const headers = await this.#getAuthorizationHeaders();
    const response = await this.#limiter.schedule(() =>
      this.#httpClient.getMacroCompetences({ headers }),
    );
    return response.body.map(({ code, libelle, type }) => ({
      code,
      label: libelle,
      type,
    }));
  }

  public async getRomeCodesOfMacroCompetence(
    macroCompetenceCode: MacroCompetenceCode,
  ): Promise<RomeCode[]> {
    const headers = await this.#getAuthorizationHeaders();
    return this.#retryStrategy.apply(async () => {
      const response = await this.#limiter.schedule(() =>
        this.#httpClient.getRomesByCompetence({
          headers,
          queryParams: {
            "code-competence": macroCompetenceCode,
            champs: "code",
          },
        }),
      );
      if (response.status === 429) throw makeRateLimitError();
      return response.body.map(({ code }) => code);
    });
  }
}
