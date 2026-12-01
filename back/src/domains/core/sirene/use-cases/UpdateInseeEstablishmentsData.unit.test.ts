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
  const recentCheckDate = subDays(now, 10);

  let uow: InMemoryUnitOfWork;
  let siretGateway: InMemorySiretGateway;
  let updateInseeEstablishmentsData: UpdateInseeEstablishmentsData;

  beforeEach(() => {
    uow = createInMemoryUow();
    siretGateway = new InMemorySiretGateway();
    updateInseeEstablishmentsData = makeUpdateInseeEstablishmentsData({
      deps: {
        uowPerformer: new InMemoryUowPerformer(uow),
        siretGateway,
        timeGateway: new CustomTimeGateway(now),
      },
    });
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
});
