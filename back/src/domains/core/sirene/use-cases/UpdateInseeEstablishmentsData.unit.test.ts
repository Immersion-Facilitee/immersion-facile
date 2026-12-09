import { addMinutes, subDays } from "date-fns";
import {
  expectPromiseToFailWithError,
  expectToEqual,
  type InseeEstablishmentDto,
  type SiretDto,
} from "shared";
import { CustomTimeGateway } from "../../time-gateway/adapters/CustomTimeGateway";
import {
  createInMemoryUow,
  type InMemoryUnitOfWork,
} from "../../unit-of-work/adapters/createInMemoryUow";
import { InMemoryUowPerformer } from "../../unit-of-work/adapters/InMemoryUowPerformer";
import { InMemorySiretGateway } from "../adapters/InMemorySiretGateway";
import {
  makeUpdateInseeEstablishmentsData,
  siretWithoutInseeDataError,
  type UpdateInseeEstablishmentsData,
} from "./UpdateInseeEstablishmentsData";

const makeInseeEstablishment = (
  siret: SiretDto,
  overrides: Partial<InseeEstablishmentDto> = {},
): InseeEstablishmentDto => ({
  siret,
  businessName: "MA P'TITE BOITE",
  address: {
    streetNumberAndAddress: "20 AVENUE DE SEGUR",
    postcode: "75007",
    city: "PARIS 7",
    departmentCode: "75",
  },
  communeInseeCode: "75107",
  diffusionStatus: "diffusible",
  isOpen: true,
  nafDto: { code: "7820Z", nomenclature: "NAFRev2" },
  numberEmployeesRange: "10-19",
  ...overrides,
});

const makeSirets = (count: number): SiretDto[] =>
  Array.from({ length: count }, (_, index) =>
    (10000000000000 + index).toString(),
  );

describe("UpdateInseeEstablishmentsData", () => {
  const now = new Date("2026-11-30T03:00:00.000Z");
  const maxQueuedSiretsToFetchPerRun = 2_000;
  const numberOfDaysAgoToCheckForInseeUpdates = 30;
  const recentCheckDate = subDays(now, 29);
  const oldCheckDate = subDays(now, 31);
  const emptyReport = {
    requestedSirets: 0,
    savedInseeEstablishments: 0,
    siretsWithoutInseeData: 0,
    siretsInError: 0,
  };

  let uow: InMemoryUnitOfWork;
  let siretGateway: InMemorySiretGateway;
  let timeGateway: CustomTimeGateway;
  let updateInseeEstablishmentsData: UpdateInseeEstablishmentsData;

  const queueSirets = (sirets: SiretDto[]) => {
    for (const siret of sirets)
      uow.inseeEstablishmentRepository.siretsToFetch[siret] = {};
  };

  const storeInseeEstablishments = (sirets: SiretDto[], checkDate: Date) => {
    for (const siret of sirets)
      uow.inseeEstablishmentRepository.inseeEstablishments[siret] = {
        inseeEstablishment: makeInseeEstablishment(siret),
        lastInseeCheckDate: checkDate,
      };
  };

  const makeUseCase = (
    maxSiretsToRefreshPerRun: number,
  ): UpdateInseeEstablishmentsData =>
    makeUpdateInseeEstablishmentsData({
      deps: {
        uowPerformer: new InMemoryUowPerformer(uow),
        siretGateway,
        timeGateway,
        maxQueuedSiretsToFetchPerRun,
        maxSiretsToRefreshPerRun,
        numberOfDaysAgoToCheckForInseeUpdates,
      },
    });

  beforeEach(() => {
    uow = createInMemoryUow();
    siretGateway = new InMemorySiretGateway();
    timeGateway = new CustomTimeGateway(now);
    updateInseeEstablishmentsData = makeUseCase(5_000);
  });

  it("does nothing when no siret is queued nor stale", async () => {
    storeInseeEstablishments(["11111111111111"], recentCheckDate);

    const report = await updateInseeEstablishmentsData.execute();

    expectToEqual(report, {
      queuedSirets: emptyReport,
      refreshedSirets: emptyReport,
    });
    expectToEqual(siretGateway.requestedInseeSiretBatches, []);
  });

  describe("queued sirets", () => {
    it("saves the insee establishments found and removes them from the queue, keeping the sirets without insee data with their error", async () => {
      const foundEstablishment = makeInseeEstablishment("11111111111111");
      siretGateway.inseeEstablishments = [foundEstablishment];
      queueSirets(["11111111111111", "22222222222222"]);

      const report = await updateInseeEstablishmentsData.execute();

      expectToEqual(report.queuedSirets, {
        requestedSirets: 2,
        savedInseeEstablishments: 1,
        siretsWithoutInseeData: 1,
        siretsInError: 0,
      });
      expectToEqual(uow.inseeEstablishmentRepository.inseeEstablishments, {
        "11111111111111": {
          inseeEstablishment: foundEstablishment,
          lastInseeCheckDate: now,
        },
      });
      expectToEqual(uow.inseeEstablishmentRepository.siretsToFetch, {
        "22222222222222": {
          lastTryDate: now,
          lastBatchError: siretWithoutInseeDataError,
        },
      });
    });

    it("requests insee by batches of 1000 sirets, up to the max per run", async () => {
      const sirets = makeSirets(2_500);
      siretGateway.inseeEstablishments = sirets.map((siret) =>
        makeInseeEstablishment(siret),
      );
      queueSirets(sirets);

      const report = await updateInseeEstablishmentsData.execute();

      expectToEqual(siretGateway.requestedInseeSiretBatches, [
        sirets.slice(0, 1_000),
        sirets.slice(1_000, 2_000),
      ]);
      expectToEqual(report.queuedSirets, {
        requestedSirets: 2_000,
        savedInseeEstablishments: 2_000,
        siretsWithoutInseeData: 0,
        siretsInError: 0,
      });
      expectToEqual(
        Object.keys(uow.inseeEstablishmentRepository.siretsToFetch),
        sirets.slice(2_000),
      );
    });

    it("records the error of a failed batch on its sirets and goes on with the next batches, without retrying it in the same run", async () => {
      const tryDateOfFailedBatch = addMinutes(now, 1);
      timeGateway.setNextDates([now, tryDateOfFailedBatch]);
      timeGateway.defaultDate = addMinutes(now, 2);
      const sirets = makeSirets(1_500);
      siretGateway.inseeEstablishments = sirets.map((siret) =>
        makeInseeEstablishment(siret),
      );
      queueSirets(sirets);
      const getInseeEstablishmentsBySirets =
        siretGateway.getInseeEstablishmentsBySirets.bind(siretGateway);
      siretGateway.getInseeEstablishmentsBySirets = async (batch) => {
        const result = await getInseeEstablishmentsBySirets(batch);
        if (siretGateway.requestedInseeSiretBatches.length === 1)
          throw new Error("INSEE API unavailable");
        return result;
      };

      const report = await updateInseeEstablishmentsData.execute();

      expectToEqual(siretGateway.requestedInseeSiretBatches, [
        sirets.slice(0, 1_000),
        sirets.slice(1_000),
      ]);
      expectToEqual(report.queuedSirets, {
        requestedSirets: 1_500,
        savedInseeEstablishments: 500,
        siretsWithoutInseeData: 0,
        siretsInError: 1_000,
      });
      expectToEqual(
        uow.inseeEstablishmentRepository.siretsToFetch,
        Object.fromEntries(
          sirets.slice(0, 1_000).map((siret) => [
            siret,
            {
              lastTryDate: tryDateOfFailedBatch,
              lastBatchError: "INSEE API unavailable",
            },
          ]),
        ),
      );
      expectToEqual(
        Object.keys(uow.inseeEstablishmentRepository.inseeEstablishments),
        sirets.slice(1_000),
      );
    });

    it("retries the sirets that failed in a previous run, not those already tried since the run started", async () => {
      const previousFailure = {
        lastTryDate: subDays(now, 1),
        lastBatchError: "INSEE API unavailable",
      };
      const failureOfThisRun = {
        lastTryDate: now,
        lastBatchError: "INSEE API unavailable",
      };
      uow.inseeEstablishmentRepository.siretsToFetch = {
        "11111111111111": previousFailure,
        "22222222222222": failureOfThisRun,
      };

      await updateInseeEstablishmentsData.execute();

      expectToEqual(siretGateway.requestedInseeSiretBatches, [
        ["11111111111111"],
      ]);
      expectToEqual(uow.inseeEstablishmentRepository.siretsToFetch, {
        "11111111111111": {
          lastTryDate: now,
          lastBatchError: siretWithoutInseeDataError,
        },
        "22222222222222": failureOfThisRun,
      });
    });
  });

  describe("refreshed sirets", () => {
    it("refreshes the insee establishments not checked recently and deletes the ones without insee data anymore", async () => {
      storeInseeEstablishments(
        ["11111111111111", "22222222222222"],
        oldCheckDate,
      );
      storeInseeEstablishments(["33333333333333"], recentCheckDate);
      const refreshedEstablishment = makeInseeEstablishment("11111111111111", {
        numberEmployeesRange: "20-49",
      });
      siretGateway.inseeEstablishments = [
        refreshedEstablishment,
        makeInseeEstablishment("33333333333333", { businessName: "IGNORÉ" }),
      ];

      const report = await updateInseeEstablishmentsData.execute();

      expectToEqual(report, {
        queuedSirets: emptyReport,
        refreshedSirets: {
          requestedSirets: 2,
          savedInseeEstablishments: 1,
          siretsWithoutInseeData: 1,
          siretsInError: 0,
        },
      });
      expectToEqual(siretGateway.requestedInseeSiretBatches, [
        ["11111111111111", "22222222222222"],
      ]);
      expectToEqual(uow.inseeEstablishmentRepository.inseeEstablishments, {
        "11111111111111": {
          inseeEstablishment: refreshedEstablishment,
          lastInseeCheckDate: now,
        },
        "33333333333333": {
          inseeEstablishment: makeInseeEstablishment("33333333333333"),
          lastInseeCheckDate: recentCheckDate,
        },
      });
    });

    it("refreshes after fetching the queued sirets, without requesting them again", async () => {
      storeInseeEstablishments(["11111111111111"], oldCheckDate);
      queueSirets(["22222222222222"]);
      siretGateway.inseeEstablishments = [
        makeInseeEstablishment("11111111111111"),
        makeInseeEstablishment("22222222222222"),
      ];

      await updateInseeEstablishmentsData.execute();

      expectToEqual(siretGateway.requestedInseeSiretBatches, [
        ["22222222222222"],
        ["11111111111111"],
      ]);
    });

    it("keeps the data of a siret without insee data that was checked again while insee answered", async () => {
      const checkedMeanwhileEstablishment = {
        inseeEstablishment: makeInseeEstablishment("11111111111111", {
          businessName: "VÉRIFIÉ ENTRE TEMPS",
        }),
        lastInseeCheckDate: addMinutes(now, -1),
      };
      storeInseeEstablishments(["11111111111111"], oldCheckDate);
      const getInseeEstablishmentsBySirets =
        siretGateway.getInseeEstablishmentsBySirets.bind(siretGateway);
      siretGateway.getInseeEstablishmentsBySirets = async (batch) => {
        uow.inseeEstablishmentRepository.inseeEstablishments = {
          "11111111111111": checkedMeanwhileEstablishment,
        };
        return getInseeEstablishmentsBySirets(batch);
      };

      const report = await updateInseeEstablishmentsData.execute();

      expectToEqual(report.refreshedSirets.siretsWithoutInseeData, 1);
      expectToEqual(uow.inseeEstablishmentRepository.inseeEstablishments, {
        "11111111111111": checkedMeanwhileEstablishment,
      });
    });

    it("dates each batch with the moment insee answered it", async () => {
      const sirets = makeSirets(1_001);
      storeInseeEstablishments(sirets, oldCheckDate);
      siretGateway.inseeEstablishments = sirets.map((siret) =>
        makeInseeEstablishment(siret),
      );
      const getInseeEstablishmentsBySirets =
        siretGateway.getInseeEstablishmentsBySirets.bind(siretGateway);
      siretGateway.getInseeEstablishmentsBySirets = async (batch) => {
        const inseeEstablishmentsBySiret =
          await getInseeEstablishmentsBySirets(batch);
        timeGateway.defaultDate = addMinutes(
          now,
          siretGateway.requestedInseeSiretBatches.length,
        );
        return inseeEstablishmentsBySiret;
      };

      await updateInseeEstablishmentsData.execute();

      expectToEqual(
        [sirets[0], sirets[1_000]].map(
          (siret) =>
            uow.inseeEstablishmentRepository.inseeEstablishments[siret]
              ?.lastInseeCheckDate,
        ),
        [addMinutes(now, 1), addMinutes(now, 2)],
      );
    });

    it("refreshes by batches of 1000 up to the maximum of sirets per run", async () => {
      const sirets = makeSirets(2_600);
      storeInseeEstablishments(sirets, oldCheckDate);
      siretGateway.inseeEstablishments = sirets.map((siret) =>
        makeInseeEstablishment(siret),
      );

      const report = await makeUseCase(2_200).execute();

      expectToEqual(
        siretGateway.requestedInseeSiretBatches.map((batch) => batch.length),
        [1_000, 1_000, 200],
      );
      expectToEqual(report.refreshedSirets, {
        requestedSirets: 2_200,
        savedInseeEstablishments: 2_200,
        siretsWithoutInseeData: 0,
        siretsInError: 0,
      });
    });

    it("stops once every stale siret has been checked, even when none is found anymore", async () => {
      storeInseeEstablishments(makeSirets(1_500), oldCheckDate);

      const report = await updateInseeEstablishmentsData.execute();

      expectToEqual(
        siretGateway.requestedInseeSiretBatches.map((batch) => batch.length),
        [1_000, 500],
      );
      expectToEqual(report.refreshedSirets, {
        requestedSirets: 1_500,
        savedInseeEstablishments: 0,
        siretsWithoutInseeData: 1_500,
        siretsInError: 0,
      });
    });

    it("stops the run on a failing batch, keeping the batches refreshed before it", async () => {
      const sirets = makeSirets(2_500);
      storeInseeEstablishments(sirets, oldCheckDate);
      siretGateway.inseeEstablishments = sirets.map((siret) =>
        makeInseeEstablishment(siret),
      );
      const inseeError = new Error("INSEE unavailable");
      const getInseeEstablishmentsBySirets =
        siretGateway.getInseeEstablishmentsBySirets.bind(siretGateway);
      let inseeCalls = 0;
      siretGateway.getInseeEstablishmentsBySirets = (batch) => {
        inseeCalls++;
        return inseeCalls === 2
          ? Promise.reject(inseeError)
          : getInseeEstablishmentsBySirets(batch);
      };

      await expectPromiseToFailWithError(
        updateInseeEstablishmentsData.execute(),
        inseeError,
      );

      expectToEqual(inseeCalls, 2);
      expectToEqual(
        Object.values(
          uow.inseeEstablishmentRepository.inseeEstablishments,
        ).filter(
          ({ lastInseeCheckDate }) =>
            lastInseeCheckDate.getTime() === now.getTime(),
        ).length,
        1_000,
      );
    });
  });
});
