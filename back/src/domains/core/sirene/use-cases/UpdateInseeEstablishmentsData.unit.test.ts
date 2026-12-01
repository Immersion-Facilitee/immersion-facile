import { subDays } from "date-fns";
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
  const numberOfDaysAgoToCheckForInseeUpdates = 30;
  const recentCheckDate = subDays(now, 10);
  const oldCheckDate = subDays(now, 40);

  let uow: InMemoryUnitOfWork;
  let siretGateway: InMemorySiretGateway;
  let updateInseeEstablishmentsData: UpdateInseeEstablishmentsData;

  const makeUseCase = (
    maxSiretsToRefreshPerRun: number,
  ): UpdateInseeEstablishmentsData =>
    makeUpdateInseeEstablishmentsData({
      deps: {
        uowPerformer: new InMemoryUowPerformer(uow),
        siretGateway,
        timeGateway: new CustomTimeGateway(now),
        numberOfDaysAgoToCheckForInseeUpdates,
        maxSiretsToRefreshPerRun,
      },
    });

  beforeEach(() => {
    uow = createInMemoryUow();
    siretGateway = new InMemorySiretGateway();
    updateInseeEstablishmentsData = makeUseCase(5_000);
  });

  describe("with given sirets", () => {
    it("saves the insee establishments found and reports the sirets not found", async () => {
      const foundEstablishment = makeInseeEstablishment("11111111111111");
      siretGateway.inseeEstablishments = [foundEstablishment];

      const report = await updateInseeEstablishmentsData.execute({
        sirets: ["11111111111111", "22222222222222"],
      });

      expectToEqual(report, {
        requestedSirets: 2,
        savedInseeEstablishments: 1,
        siretsNotFoundAtInsee: 1,
        siretsInError: 0,
      });
      expectToEqual(uow.inseeEstablishmentRepository.inseeEstablishments, {
        "11111111111111": {
          inseeEstablishment: foundEstablishment,
          lastInseeCheckDate: now,
        },
      });
    });

    it("replaces the data of an already stored insee establishment", async () => {
      uow.inseeEstablishmentRepository.inseeEstablishments = {
        "11111111111111": {
          inseeEstablishment: makeInseeEstablishment("11111111111111"),
          lastInseeCheckDate: recentCheckDate,
        },
      };
      const updatedEstablishment = makeInseeEstablishment("11111111111111", {
        businessName: "NOUVEAU NOM",
        isOpen: false,
      });
      siretGateway.inseeEstablishments = [updatedEstablishment];

      await updateInseeEstablishmentsData.execute({
        sirets: ["11111111111111"],
      });

      expectToEqual(uow.inseeEstablishmentRepository.inseeEstablishments, {
        "11111111111111": {
          inseeEstablishment: updatedEstablishment,
          lastInseeCheckDate: now,
        },
      });
    });

    it("requests insee by batches of 1000 distinct sirets", async () => {
      const sirets = makeSirets(2_500);

      const report = await updateInseeEstablishmentsData.execute({
        sirets: [...sirets, sirets[0]],
      });

      expectToEqual(
        siretGateway.requestedInseeSiretBatches.map((batch) => batch.length),
        [1_000, 1_000, 500],
      );
      expectToEqual(report.requestedSirets, 2_500);
    });

    it("does nothing without sirets", async () => {
      const report = await updateInseeEstablishmentsData.execute({
        sirets: [],
      });

      expectToEqual(report, {
        requestedSirets: 0,
        savedInseeEstablishments: 0,
        siretsNotFoundAtInsee: 0,
        siretsInError: 0,
      });
      expectToEqual(siretGateway.requestedInseeSiretBatches, []);
    });
  });

  describe("without given sirets", () => {
    it("refreshes the insee establishments not checked recently and marks the ones not found as checked", async () => {
      const notRecentlyCheckedEstablishment =
        makeInseeEstablishment("11111111111111");
      const notFoundAnymoreEstablishment =
        makeInseeEstablishment("22222222222222");
      const recentlyCheckedEstablishment =
        makeInseeEstablishment("33333333333333");
      uow.inseeEstablishmentRepository.inseeEstablishments = {
        "11111111111111": {
          inseeEstablishment: notRecentlyCheckedEstablishment,
          lastInseeCheckDate: oldCheckDate,
        },
        "22222222222222": {
          inseeEstablishment: notFoundAnymoreEstablishment,
          lastInseeCheckDate: oldCheckDate,
        },
        "33333333333333": {
          inseeEstablishment: recentlyCheckedEstablishment,
          lastInseeCheckDate: recentCheckDate,
        },
      };
      const refreshedEstablishment = makeInseeEstablishment("11111111111111", {
        numberEmployeesRange: "20-49",
      });
      siretGateway.inseeEstablishments = [
        refreshedEstablishment,
        makeInseeEstablishment("33333333333333", { businessName: "IGNORÉ" }),
      ];

      const report = await updateInseeEstablishmentsData.execute({});

      expectToEqual(report, {
        requestedSirets: 2,
        savedInseeEstablishments: 1,
        siretsNotFoundAtInsee: 1,
        siretsInError: 0,
      });
      expectToEqual(siretGateway.requestedInseeSiretBatches, [
        ["11111111111111", "22222222222222"],
      ]);
      expectToEqual(uow.inseeEstablishmentRepository.inseeEstablishments, {
        "11111111111111": {
          inseeEstablishment: refreshedEstablishment,
          lastInseeCheckDate: now,
        },
        "22222222222222": {
          inseeEstablishment: notFoundAnymoreEstablishment,
          lastInseeCheckDate: now,
        },
        "33333333333333": {
          inseeEstablishment: recentlyCheckedEstablishment,
          lastInseeCheckDate: recentCheckDate,
        },
      });
    });

    it("refreshes by batches of 1000 up to the maximum of sirets per run", async () => {
      const sirets = makeSirets(2_600);
      uow.inseeEstablishmentRepository.inseeEstablishments = Object.fromEntries(
        sirets.map((siret) => [
          siret,
          {
            inseeEstablishment: makeInseeEstablishment(siret),
            lastInseeCheckDate: oldCheckDate,
          },
        ]),
      );
      siretGateway.inseeEstablishments = sirets.map((siret) =>
        makeInseeEstablishment(siret),
      );

      const report = await makeUseCase(2_200).execute({});

      expectToEqual(
        siretGateway.requestedInseeSiretBatches.map((batch) => batch.length),
        [1_000, 1_000, 200],
      );
      expectToEqual(report, {
        requestedSirets: 2_200,
        savedInseeEstablishments: 2_200,
        siretsNotFoundAtInsee: 0,
        siretsInError: 0,
      });
    });

    it("stops once every stale siret has been checked, even when none is found anymore", async () => {
      const sirets = makeSirets(1_500);
      uow.inseeEstablishmentRepository.inseeEstablishments = Object.fromEntries(
        sirets.map((siret) => [
          siret,
          {
            inseeEstablishment: makeInseeEstablishment(siret),
            lastInseeCheckDate: oldCheckDate,
          },
        ]),
      );

      const report = await updateInseeEstablishmentsData.execute({});

      expectToEqual(
        siretGateway.requestedInseeSiretBatches.map((batch) => batch.length),
        [1_000, 500],
      );
      expectToEqual(report, {
        requestedSirets: 1_500,
        savedInseeEstablishments: 0,
        siretsNotFoundAtInsee: 1_500,
        siretsInError: 0,
      });
    });
  });
});
