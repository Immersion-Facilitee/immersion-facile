import { subDays, subHours } from "date-fns";
import { expectToEqual, type InseeEstablishmentDto } from "shared";
import {
  createInMemoryUow,
  type InMemoryUnitOfWork,
} from "../../unit-of-work/adapters/createInMemoryUow";
import {
  InMemorySiretGateway,
  TEST_OPEN_ESTABLISHMENT_1,
} from "../adapters/InMemorySiretGateway";
import { getSiretEstablishment } from "./getSiretEstablishment";

const siret = "11110000111100";

const inseeEstablishment: InseeEstablishmentDto = {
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
};

describe("getSiretEstablishment", () => {
  const now = new Date("2026-11-30T10:00:00.000Z");
  let uow: InMemoryUnitOfWork;
  let siretGateway: InMemorySiretGateway;

  beforeEach(() => {
    uow = createInMemoryUow();
    siretGateway = new InMemorySiretGateway();
  });

  it("uses the insee establishment checked less than a day ago, without calling insee", async () => {
    uow.inseeEstablishmentRepository.inseeEstablishments = {
      [siret]: { inseeEstablishment, lastInseeCheckDate: subHours(now, 23) },
    };

    expectToEqual(
      await getSiretEstablishment({ siret }, { uow, siretGateway, now }),
      {
        siret,
        businessName: "MA P'TITE BOITE",
        businessAddress: "20 AVENUE DE SEGUR 75007 PARIS 7",
        isOpen: true,
        nafDto: { code: "7820Z", nomenclature: "NAFRev2" },
        numberEmployeesRange: "10-19",
      },
    );
    expectToEqual(siretGateway.requestedInseeSiretBatches, []);
  });

  it("fetches and stores the insee establishment when the stored one is older than a day", async () => {
    uow.inseeEstablishmentRepository.inseeEstablishments = {
      [siret]: {
        inseeEstablishment: { ...inseeEstablishment, businessName: "ANCIEN" },
        lastInseeCheckDate: subDays(now, 2),
      },
    };
    siretGateway.inseeEstablishments = [inseeEstablishment];

    const siretEstablishment = await getSiretEstablishment(
      { siret },
      { uow, siretGateway, now },
    );

    expectToEqual(siretEstablishment?.businessName, "MA P'TITE BOITE");
    expectToEqual(uow.inseeEstablishmentRepository.inseeEstablishments, {
      [siret]: { inseeEstablishment, lastInseeCheckDate: now },
    });
  });

  it("names the establishment after its commercial name when it has one", async () => {
    siretGateway.inseeEstablishments = [
      { ...inseeEstablishment, commercialName: "ATOL OPTIQUE" },
    ];

    expectToEqual(
      (await getSiretEstablishment({ siret }, { uow, siretGateway, now }))
        ?.businessName,
      "ATOL OPTIQUE",
    );
  });

  it.each([
    { missing: "name", incompleteData: { businessName: "" } },
    { missing: "naf", incompleteData: { nafDto: undefined } },
  ])(
    "falls back on the siret gateway when the insee establishment has no $missing, but keeps it stored",
    async ({ incompleteData }) => {
      siretGateway.inseeEstablishments = [
        {
          ...inseeEstablishment,
          siret: TEST_OPEN_ESTABLISHMENT_1.siret,
          ...incompleteData,
        },
      ];

      expectToEqual(
        await getSiretEstablishment(
          { siret: TEST_OPEN_ESTABLISHMENT_1.siret },
          { uow, siretGateway, now },
        ),
        TEST_OPEN_ESTABLISHMENT_1,
      );
      expectToEqual(
        Object.keys(uow.inseeEstablishmentRepository.inseeEstablishments),
        [TEST_OPEN_ESTABLISHMENT_1.siret],
      );
    },
  );

  it("does not return a closed establishment unless closed establishments are included", async () => {
    siretGateway.inseeEstablishments = [
      { ...inseeEstablishment, isOpen: false },
    ];

    expectToEqual(
      await getSiretEstablishment({ siret }, { uow, siretGateway, now }),
      null,
    );
    expectToEqual(
      (
        await getSiretEstablishment(
          { siret, includeClosedEstablishments: true },
          { uow, siretGateway, now },
        )
      )?.isOpen,
      false,
    );
  });

  it("trusts insee saying the establishment is closed even when its name or naf is missing", async () => {
    siretGateway.inseeEstablishments = [
      {
        ...inseeEstablishment,
        siret: TEST_OPEN_ESTABLISHMENT_1.siret,
        isOpen: false,
        nafDto: undefined,
      },
    ];

    expectToEqual(
      await getSiretEstablishment(
        { siret: TEST_OPEN_ESTABLISHMENT_1.siret },
        { uow, siretGateway, now },
      ),
      null,
    );
  });

  it("falls back on the siret gateway when insee does not return the establishment", async () => {
    expectToEqual(
      await getSiretEstablishment(
        { siret: TEST_OPEN_ESTABLISHMENT_1.siret },
        { uow, siretGateway, now },
      ),
      TEST_OPEN_ESTABLISHMENT_1,
    );
    expectToEqual(uow.inseeEstablishmentRepository.inseeEstablishments, {});
  });

  it("falls back on the siret gateway when insee fails", async () => {
    siretGateway.getInseeEstablishmentsBySirets = () =>
      Promise.reject(new Error("INSEE unavailable"));

    expectToEqual(
      await getSiretEstablishment(
        { siret: TEST_OPEN_ESTABLISHMENT_1.siret },
        { uow, siretGateway, now },
      ),
      TEST_OPEN_ESTABLISHMENT_1,
    );
  });
});
