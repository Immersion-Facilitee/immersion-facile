import { addMinutes, subDays } from "date-fns";
import {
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

  let uow: InMemoryUnitOfWork;
  let siretGateway: InMemorySiretGateway;
  let timeGateway: CustomTimeGateway;
  let updateInseeEstablishmentsData: UpdateInseeEstablishmentsData;

  const queueSirets = (sirets: SiretDto[]) => {
    for (const siret of sirets)
      uow.inseeEstablishmentRepository.siretsToFetch[siret] = {};
  };

  beforeEach(() => {
    uow = createInMemoryUow();
    siretGateway = new InMemorySiretGateway();
    timeGateway = new CustomTimeGateway(now);
    updateInseeEstablishmentsData = makeUpdateInseeEstablishmentsData({
      deps: {
        uowPerformer: new InMemoryUowPerformer(uow),
        siretGateway,
        timeGateway,
        maxQueuedSiretsToFetchPerRun,
      },
    });
  });

  describe("queued sirets", () => {
    it("does nothing when no siret is queued", async () => {
      const report = await updateInseeEstablishmentsData.execute();

      expectToEqual(report, {
        queuedSirets: {
          requestedSirets: 0,
          savedInseeEstablishments: 0,
          siretsWithoutInseeData: 0,
          siretsInError: 0,
        },
      });
      expectToEqual(siretGateway.requestedInseeSiretBatches, []);
    });

    it("saves the insee establishments found and removes them from the queue, keeping the sirets without insee data with their error", async () => {
      const foundEstablishment = makeInseeEstablishment("11111111111111");
      siretGateway.inseeEstablishments = [foundEstablishment];
      queueSirets(["11111111111111", "22222222222222"]);

      const report = await updateInseeEstablishmentsData.execute();

      expectToEqual(report, {
        queuedSirets: {
          requestedSirets: 2,
          savedInseeEstablishments: 1,
          siretsWithoutInseeData: 1,
          siretsInError: 0,
        },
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
});
