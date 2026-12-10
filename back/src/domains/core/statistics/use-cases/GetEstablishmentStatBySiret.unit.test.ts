import { errors, expectPromiseToFailWithError, expectToEqual } from "shared";
import { ApiConsumerBuilder } from "../../api-consumer/adapters/InMemoryApiConsumerRepository";
import {
  createInMemoryUow,
  type InMemoryUnitOfWork,
} from "../../unit-of-work/adapters/createInMemoryUow";
import { InMemoryUowPerformer } from "../../unit-of-work/adapters/InMemoryUowPerformer";
import { fakeEstablishmentStatsResponse } from "../adapters/InMemoryStatisticQueries";
import {
  type GetEstablishmentStatBySiret,
  makeGetEstablishmentStatBySiret,
} from "./GetEstablishmentStatBySiret";

const apiConsumer = new ApiConsumerBuilder()
  .withRights({
    statistics: { kinds: ["READ"], scope: "no-scope", subscriptions: [] },
  })
  .build();

const establishmentStat = fakeEstablishmentStatsResponse.data[0];

describe("GetEstablishmentStatBySiret", () => {
  let getEstablishmentStatBySiret: GetEstablishmentStatBySiret;
  let uow: InMemoryUnitOfWork;

  beforeEach(() => {
    uow = createInMemoryUow();
    getEstablishmentStatBySiret = makeGetEstablishmentStatBySiret({
      uowPerformer: new InMemoryUowPerformer(uow),
    });
  });

  it("throws Forbidden if ApiConsumer does not have 'READ' right on statistics", async () => {
    const apiConsumerWithoutReadRight = new ApiConsumerBuilder()
      .withRights({
        statistics: { kinds: [], scope: "no-scope", subscriptions: [] },
      })
      .build();

    await expectPromiseToFailWithError(
      getEstablishmentStatBySiret.execute(
        { siret: establishmentStat.siret },
        apiConsumerWithoutReadRight,
      ),
      errors.apiConsumer.notEnoughPrivilege(),
    );
  });

  it("throws BadRequest if siret is invalid", async () => {
    await expectPromiseToFailWithError(
      getEstablishmentStatBySiret.execute(
        { siret: "not-a-siret" },
        apiConsumer,
      ),
      errors.inputs.badSchema({
        useCaseName: "GetEstablishmentStatBySiret",
        id: "not-a-siret",
        flattenErrors: ["siret : SIRET doit être composé de 14 chiffres"],
      }),
    );
  });

  it("throws NotFound if there are no stats for this siret", async () => {
    const siret = "12345678901234";

    await expectPromiseToFailWithError(
      getEstablishmentStatBySiret.execute({ siret }, apiConsumer),
      errors.establishment.notFound({ siret }),
    );
  });

  it("gets the establishment stat for the siret", async () => {
    uow.statisticQueries.establishmentStatBySiret = establishmentStat;

    const result = await getEstablishmentStatBySiret.execute(
      { siret: "1234 5678 9012 34" },
      apiConsumer,
    );

    expectToEqual(result, establishmentStat);
    expectToEqual(uow.statisticQueries.getEstablishmentStatBySiretCalls, [
      "12345678901234",
    ]);
  });
});
