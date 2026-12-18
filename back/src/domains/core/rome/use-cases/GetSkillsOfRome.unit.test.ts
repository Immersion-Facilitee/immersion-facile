import {
  BadRequestError,
  expectPromiseToFailWithError,
  expectToEqual,
  type SkillDto,
} from "shared";
import { createInMemoryUow } from "../../unit-of-work/adapters/createInMemoryUow";
import { InMemoryUowPerformer } from "../../unit-of-work/adapters/InMemoryUowPerformer";
import { InMemoryRomeRepository } from "../adapters/InMemoryRomeRepository";
import { type GetSkillsOfRome, makeGetSkillsOfRome } from "./GetSkillsOfRome";

describe("GetSkillsOfRome", () => {
  let romeRepository: InMemoryRomeRepository;
  let getSkillsOfRome: GetSkillsOfRome;

  beforeEach(() => {
    romeRepository = new InMemoryRomeRepository();
    getSkillsOfRome = makeGetSkillsOfRome({
      uowPerformer: new InMemoryUowPerformer({
        ...createInMemoryUow(),
        romeRepository,
      }),
    });
  });

  it("returns the skills of the requested rome", async () => {
    const skills: SkillDto[] = [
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
    romeRepository.skillsOfRome = skills;

    expectToEqual(await getSkillsOfRome.execute({ romeCode: "D1106" }), skills);
    expectToEqual(romeRepository.requestedSkillsRomeCodes, ["D1106"]);
  });

  it("rejects an invalid rome code without querying the repository", async () => {
    await expectPromiseToFailWithError(
      getSkillsOfRome.execute({ romeCode: "not-a-rome" }),
      new BadRequestError(
        "Schema validation failed in usecase GetSkillsOfRome. See issues for details.",
        ["romeCode : Code ROME incorrect"],
      ),
    );
    expectToEqual(romeRepository.requestedSkillsRomeCodes, []);
  });
});
