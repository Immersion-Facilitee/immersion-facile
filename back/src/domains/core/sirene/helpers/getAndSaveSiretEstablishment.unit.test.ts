import { addSeconds, subHours } from "date-fns";
import {
  errors,
  expectPromiseToFailWithError,
  expectToEqual,
  type InseeEstablishmentDto,
} from "shared";
import { CustomTimeGateway } from "../../time-gateway/adapters/CustomTimeGateway";
import {
  createInMemoryUow,
  type InMemoryUnitOfWork,
} from "../../unit-of-work/adapters/createInMemoryUow";
import {
  InMemorySiretGateway,
  TEST_OPEN_ESTABLISHMENT_1,
} from "../adapters/InMemorySiretGateway";
import type { SiretEstablishmentResponseDto } from "../ports/SiretGateway";
import { getAndSaveSiretEstablishment } from "./getAndSaveSiretEstablishment";

const siret = TEST_OPEN_ESTABLISHMENT_1.siret;

const inseeEstablishment: InseeEstablishmentDto = {
  siret,
  businessName: "MA P'TITE BOITE SAS",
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

const siretEstablishmentFromInseeEstablishment: SiretEstablishmentResponseDto =
  {
    siret,
    businessName: "MA P'TITE BOITE SAS",
    businessAddress: "20 AVENUE DE SEGUR 75007 PARIS 7",
    isOpen: true,
    nafDto: { code: "7820Z", nomenclature: "NAFRev2" },
    numberEmployeesRange: "10-19",
  };

const unnamedInseeEstablishment: InseeEstablishmentDto = {
  ...inseeEstablishment,
  businessName: "",
  diffusionStatus: "partiallyDiffusible",
};

describe("getAndSaveSiretEstablishment", () => {
  const now = new Date("2026-11-30T10:00:00.000Z");
  let uow: InMemoryUnitOfWork;
  let siretGateway: InMemorySiretGateway;
  let timeGateway: CustomTimeGateway;

  beforeEach(() => {
    uow = createInMemoryUow();
    siretGateway = new InMemorySiretGateway();
    timeGateway = new CustomTimeGateway(now);
  });

  describe("with sirene data checked less than 24 hours ago", () => {
    it("answers from the stored sirene data without calling the siret gateway", async () => {
      uow.inseeEstablishmentRepository.inseeEstablishments = {
        [siret]: { inseeEstablishment, lastInseeCheckDate: subHours(now, 23) },
      };

      expectToEqual(
        await getAndSaveSiretEstablishment(
          { siret },
          { uow, siretGateway, timeGateway },
        ),
        siretEstablishmentFromInseeEstablishment,
      );
      expectToEqual(siretGateway.establishmentLookups, []);
    });

    it("names the establishment after its commercial name when it has one, and leaves out an empty street", async () => {
      uow.inseeEstablishmentRepository.inseeEstablishments = {
        [siret]: {
          inseeEstablishment: {
            ...inseeEstablishment,
            commercialName: "MA P'TITE BOITE",
            address: {
              ...inseeEstablishment.address,
              streetNumberAndAddress: "",
            },
            nafDto: undefined,
          },
          lastInseeCheckDate: subHours(now, 1),
        },
      };

      expectToEqual(
        await getAndSaveSiretEstablishment(
          { siret },
          { uow, siretGateway, timeGateway },
        ),
        {
          siret,
          businessName: "MA P'TITE BOITE",
          businessAddress: "75007 PARIS 7",
          isOpen: true,
          numberEmployeesRange: "10-19",
        },
      );
    });

    it("does not return a stored closed establishment unless closed establishments are included", async () => {
      uow.inseeEstablishmentRepository.inseeEstablishments = {
        [siret]: {
          inseeEstablishment: { ...inseeEstablishment, isOpen: false },
          lastInseeCheckDate: subHours(now, 1),
        },
      };

      expectToEqual(
        await getAndSaveSiretEstablishment(
          { siret },
          { uow, siretGateway, timeGateway },
        ),
        null,
      );
      expectToEqual(
        (
          await getAndSaveSiretEstablishment(
            { siret, includeClosedEstablishments: true },
            { uow, siretGateway, timeGateway },
          )
        )?.isOpen,
        false,
      );
      expectToEqual(siretGateway.establishmentLookups, []);
    });

    it("calls the siret gateway when the stored sirene data has no name", async () => {
      uow.inseeEstablishmentRepository.inseeEstablishments = {
        [siret]: {
          inseeEstablishment: unnamedInseeEstablishment,
          lastInseeCheckDate: subHours(now, 1),
        },
      };

      expectToEqual(
        await getAndSaveSiretEstablishment(
          { siret },
          { uow, siretGateway, timeGateway },
        ),
        TEST_OPEN_ESTABLISHMENT_1,
      );
      expectToEqual(siretGateway.establishmentLookups, [
        { siret, includeClosedEstablishments: true },
      ]);
    });
  });

  describe("without sirene data checked less than 24 hours ago", () => {
    it("stores the sirene data given by the siret gateway, checked when it answered, and answers the same as from the stored data", async () => {
      const siretGatewayAnswerDate = addSeconds(now, 30);
      const getEstablishmentBySiret =
        siretGateway.getEstablishmentBySiret.bind(siretGateway);
      siretGateway.getEstablishmentBySiret = async (...lookup) => {
        const establishment = await getEstablishmentBySiret(...lookup);
        timeGateway.defaultDate = siretGatewayAnswerDate;
        return establishment;
      };
      siretGateway.setSirenEstablishment({
        ...TEST_OPEN_ESTABLISHMENT_1,
        inseeEstablishment,
      });
      uow.inseeEstablishmentRepository.inseeEstablishments = {
        [siret]: {
          inseeEstablishment: { ...inseeEstablishment, businessName: "ANCIEN" },
          lastInseeCheckDate: subHours(now, 24),
        },
      };

      expectToEqual(
        await getAndSaveSiretEstablishment(
          { siret, includeClosedEstablishments: true },
          { uow, siretGateway, timeGateway },
        ),
        siretEstablishmentFromInseeEstablishment,
      );
      expectToEqual(uow.inseeEstablishmentRepository.inseeEstablishments, {
        [siret]: {
          inseeEstablishment,
          lastInseeCheckDate: siretGatewayAnswerDate,
        },
      });
      expectToEqual(
        await getAndSaveSiretEstablishment(
          { siret },
          { uow, siretGateway, timeGateway },
        ),
        siretEstablishmentFromInseeEstablishment,
      );
      expectToEqual(siretGateway.establishmentLookups, [
        { siret, includeClosedEstablishments: true },
      ]);
    });

    it("stores the closing of an establishment found closed by the siret gateway without returning it, as from the stored data", async () => {
      uow.inseeEstablishmentRepository.inseeEstablishments = {
        [siret]: {
          inseeEstablishment,
          lastInseeCheckDate: subHours(now, 25),
        },
      };
      siretGateway.setSirenEstablishment({
        ...TEST_OPEN_ESTABLISHMENT_1,
        isOpen: false,
        inseeEstablishment: { ...inseeEstablishment, isOpen: false },
      });

      expectToEqual(
        await getAndSaveSiretEstablishment(
          { siret },
          { uow, siretGateway, timeGateway },
        ),
        null,
      );
      expectToEqual(
        await getAndSaveSiretEstablishment(
          { siret },
          { uow, siretGateway, timeGateway },
        ),
        null,
      );
      expectToEqual(uow.inseeEstablishmentRepository.inseeEstablishments, {
        [siret]: {
          inseeEstablishment: { ...inseeEstablishment, isOpen: false },
          lastInseeCheckDate: now,
        },
      });
      expectToEqual(siretGateway.establishmentLookups, [
        { siret, includeClosedEstablishments: true },
      ]);
    });

    it("stores sirene data without a name but answers with the siret gateway establishment", async () => {
      siretGateway.setSirenEstablishment({
        ...TEST_OPEN_ESTABLISHMENT_1,
        inseeEstablishment: unnamedInseeEstablishment,
      });

      expectToEqual(
        await getAndSaveSiretEstablishment(
          { siret },
          { uow, siretGateway, timeGateway },
        ),
        TEST_OPEN_ESTABLISHMENT_1,
      );
      expectToEqual(
        uow.inseeEstablishmentRepository.inseeEstablishments[siret]
          ?.inseeEstablishment,
        unnamedInseeEstablishment,
      );
    });

    it("does not return a closed establishment without sirene data found by the siret gateway unless closed establishments are included", async () => {
      const closedEstablishment: SiretEstablishmentResponseDto = {
        ...TEST_OPEN_ESTABLISHMENT_1,
        isOpen: false,
      };
      siretGateway.setSirenEstablishment(closedEstablishment);

      expectToEqual(
        await getAndSaveSiretEstablishment(
          { siret },
          { uow, siretGateway, timeGateway },
        ),
        null,
      );
      expectToEqual(
        await getAndSaveSiretEstablishment(
          { siret, includeClosedEstablishments: true },
          { uow, siretGateway, timeGateway },
        ),
        closedEstablishment,
      );
      expectToEqual(uow.inseeEstablishmentRepository.inseeEstablishments, {});
    });

    it("returns the siret gateway establishment without storing anything when it gives no sirene data", async () => {
      expectToEqual(
        await getAndSaveSiretEstablishment(
          { siret },
          { uow, siretGateway, timeGateway },
        ),
        TEST_OPEN_ESTABLISHMENT_1,
      );
      expectToEqual(uow.inseeEstablishmentRepository.inseeEstablishments, {});
    });

    it("returns null without storing anything when the siret is not found", async () => {
      expectToEqual(
        await getAndSaveSiretEstablishment(
          { siret: "40440440440400" },
          { uow, siretGateway, timeGateway },
        ),
        null,
      );
      expectToEqual(uow.inseeEstablishmentRepository.inseeEstablishments, {});
    });

    it("lets the siret gateway errors through", async () => {
      siretGateway.setError(new Error("unavailable"));

      await expectPromiseToFailWithError(
        getAndSaveSiretEstablishment(
          { siret },
          { uow, siretGateway, timeGateway },
        ),
        errors.siretApi.unavailable({ serviceName: "Sirene API" }),
      );
    });
  });
});
