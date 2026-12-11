import {
  type ApiConsumer,
  errors,
  type WithSiretDto,
  withSiretSchema,
} from "shared";
import { useCaseBuilder } from "../../useCaseBuilder";
import type { EstablishmentStat } from "./GetEstablishmentStats";

export type GetEstablishmentStatBySiret = ReturnType<
  typeof makeGetEstablishmentStatBySiret
>;
export const makeGetEstablishmentStatBySiret = useCaseBuilder(
  "GetEstablishmentStatBySiret",
)
  .withInput<WithSiretDto>(withSiretSchema)
  .withOutput<EstablishmentStat>()
  .withCurrentUser<ApiConsumer>()
  .build(async ({ inputParams: { siret }, uow, currentUser: apiConsumer }) => {
    if (!apiConsumer.rights.statistics.kinds.includes("READ"))
      throw errors.apiConsumer.notEnoughPrivilege();

    const establishmentStat =
      await uow.statisticQueries.getEstablishmentStatBySiret(siret);
    if (!establishmentStat) throw errors.establishment.notFound({ siret });

    return establishmentStat;
  });
