import {
  BadRequestError,
  expectPromiseToFailWithError,
  expectToEqual,
  type MacroCompetenceDto,
} from "shared";
import { createInMemoryUow } from "../../unit-of-work/adapters/createInMemoryUow";
import { InMemoryUowPerformer } from "../../unit-of-work/adapters/InMemoryUowPerformer";
import { InMemoryRomeRepository } from "../adapters/InMemoryRomeRepository";
import {
  type GetMacroCompetencesOfRome,
  makeGetMacroCompetencesOfRome,
} from "./GetMacroCompetencesOfRome";

describe("GetMacroCompetencesOfRome", () => {
  let romeRepository: InMemoryRomeRepository;
  let getMacroCompetencesOfRome: GetMacroCompetencesOfRome;

  beforeEach(() => {
    romeRepository = new InMemoryRomeRepository();
    getMacroCompetencesOfRome = makeGetMacroCompetencesOfRome({
      uowPerformer: new InMemoryUowPerformer({
        ...createInMemoryUow(),
        romeRepository,
      }),
    });
  });

  it("returns the macro competences of the requested rome", async () => {
    const macroCompetences: MacroCompetenceDto[] = [
      {
        code: "300393",
        label: "Accueillir des clients",
        type: "MACRO-SAVOIR-FAIRE",
      },
      {
        code: "400001",
        label: "Faire preuve de rigueur",
        type: "MACRO-SAVOIR-ETRE-PROFESSIONNEL",
      },
    ];
    romeRepository.macroCompetencesOfRome = macroCompetences;

    expectToEqual(
      await getMacroCompetencesOfRome.execute({ romeCode: "D1106" }),
      macroCompetences,
    );
    expectToEqual(romeRepository.requestedMacroCompetencesRomeCodes, ["D1106"]);
  });

  it("rejects an invalid rome code without querying the repository", async () => {
    await expectPromiseToFailWithError(
      getMacroCompetencesOfRome.execute({ romeCode: "not-a-rome" }),
      new BadRequestError(
        "Schema validation failed in usecase GetMacroCompetencesOfRome. See issues for details.",
        ["romeCode : Code ROME incorrect"],
      ),
    );
    expectToEqual(romeRepository.requestedMacroCompetencesRomeCodes, []);
  });
});
