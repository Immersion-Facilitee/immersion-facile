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
  type AddMissingInseeEstablishmentsData,
  makeAddMissingInseeEstablishmentsData,
} from "./AddMissingInseeEstablishmentsData";
import { makeUpdateInseeEstablishmentsData } from "./UpdateInseeEstablishmentsData";

const makeInseeEstablishment = (siret: SiretDto): InseeEstablishmentDto => ({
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
});

const makeSirets = (from: number, count: number): SiretDto[] =>
  Array.from({ length: count }, (_, index) =>
    (10000000000000 + from + index).toString(),
  );

describe("AddMissingInseeEstablishmentsData", () => {
  const now = new Date("2026-11-30T03:00:00.000Z");

  let uow: InMemoryUnitOfWork;
  let siretGateway: InMemorySiretGateway;

  const makeUseCase = (
    maxSiretsToAddPerRun: number,
  ): AddMissingInseeEstablishmentsData => {
    const uowPerformer = new InMemoryUowPerformer(uow);
    return makeAddMissingInseeEstablishmentsData({
      deps: {
        uowPerformer,
        maxSiretsToAddPerRun,
        updateInseeEstablishmentsData: makeUpdateInseeEstablishmentsData({
          deps: {
            uowPerformer,
            siretGateway,
            timeGateway: new CustomTimeGateway(now),
            numberOfDaysAgoToCheckForInseeUpdates: 30,
            maxSiretsToRefreshPerRun: 5_000,
          },
        }),
      },
    });
  };

  beforeEach(() => {
    uow = createInMemoryUow();
    siretGateway = new InMemorySiretGateway();
  });

  it("adds the insee data of the known sirets missing it, page after page from the last siret", async () => {
    const firstPage = makeSirets(0, 1_000);
    const secondPage = makeSirets(1_000, 300);
    uow.inseeEstablishmentRepository.siretsWithoutInseeDataPages = [
      firstPage,
      secondPage,
    ];
    siretGateway.inseeEstablishments = [...firstPage, ...secondPage]
      .slice(1)
      .map(makeInseeEstablishment);

    const report = await makeUseCase(50_000).execute();

    expectToEqual(report, {
      requestedSirets: 1_300,
      savedInseeEstablishments: 1_299,
      siretsNotFoundAtInsee: 1,
      siretsInError: 0,
    });
    expectToEqual(
      uow.inseeEstablishmentRepository.siretsWithoutInseeDataRequests,
      [
        { afterSiret: null, limit: 1_000 },
        { afterSiret: firstPage[999], limit: 1_000 },
      ],
    );
    expectToEqual(
      Object.keys(uow.inseeEstablishmentRepository.inseeEstablishments).length,
      1_299,
    );
  });

  it("keeps adding the next pages when insee fails on a page, and reports its sirets in error", async () => {
    const failingPage = makeSirets(0, 1_000);
    const nextPage = makeSirets(1_000, 300);
    uow.inseeEstablishmentRepository.siretsWithoutInseeDataPages = [
      failingPage,
      nextPage,
    ];
    siretGateway.inseeEstablishments = nextPage.map(makeInseeEstablishment);
    const getInseeEstablishmentsBySirets =
      siretGateway.getInseeEstablishmentsBySirets.bind(siretGateway);
    siretGateway.getInseeEstablishmentsBySirets = (sirets) =>
      sirets.includes(failingPage[0])
        ? Promise.reject(new Error("INSEE unavailable"))
        : getInseeEstablishmentsBySirets(sirets);

    const report = await makeUseCase(50_000).execute();

    expectToEqual(report, {
      requestedSirets: 1_300,
      savedInseeEstablishments: 300,
      siretsNotFoundAtInsee: 0,
      siretsInError: 1_000,
    });
    expectToEqual(
      Object.keys(uow.inseeEstablishmentRepository.inseeEstablishments),
      nextPage,
    );
  });

  it("stops at the maximum of sirets to add per run", async () => {
    uow.inseeEstablishmentRepository.siretsWithoutInseeDataPages = [
      makeSirets(0, 1_000),
      makeSirets(1_000, 500),
    ];

    const report = await makeUseCase(1_500).execute();

    expectToEqual(
      uow.inseeEstablishmentRepository.siretsWithoutInseeDataRequests,
      [
        { afterSiret: null, limit: 1_000 },
        { afterSiret: makeSirets(999, 1)[0], limit: 500 },
      ],
    );
    expectToEqual(report.requestedSirets, 1_500);
  });

  it("does nothing when no known siret misses insee data", async () => {
    const report = await makeUseCase(50_000).execute();

    expectToEqual(report, {
      requestedSirets: 0,
      savedInseeEstablishments: 0,
      siretsNotFoundAtInsee: 0,
      siretsInError: 0,
    });
    expectToEqual(siretGateway.requestedInseeSiretBatches, []);
  });
});
