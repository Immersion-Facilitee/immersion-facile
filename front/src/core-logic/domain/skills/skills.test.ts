import { expectToEqual, type SkillDto } from "shared";
import { skillsSelectors } from "src/core-logic/domain/skills/skills.selectors";
import { skillsSlice } from "src/core-logic/domain/skills/skills.slice";
import {
  createTestStore,
  type TestDependencies,
} from "src/core-logic/storeConfig/createTestStore";
import type { ReduxStore } from "src/core-logic/storeConfig/store";

const hardSkills: SkillDto = {
  code: "300001",
  label: "Préparer des produits alimentaires",
  type: "MACRO-SAVOIR-FAIRE",
};

const softSkills: SkillDto = {
  code: "400001",
  label: "Travailler en équipe",
  type: "MACRO-SAVOIR-ETRE-PROFESSIONNEL",
};

describe("skills epic", () => {
  let store: ReduxStore;
  let dependencies: TestDependencies;

  beforeEach(() => {
    ({ store, dependencies } = createTestStore());
  });

  it("fetches the skills of a rome and splits them by type", () => {
    store.dispatch(
      skillsSlice.actions.fetchSkillsRequested({
        romeCode: "D1102",
      }),
    );
    expectToEqual(skillsSelectors.isLoading(store.getState()), true);

    dependencies.formCompletionGateway.skills$.next([hardSkills, softSkills]);

    expectToEqual(skillsSelectors.isLoading(store.getState()), false);
    expectToEqual(skillsSelectors.hardSkills(store.getState()), [hardSkills]);
    expectToEqual(skillsSelectors.softSkills(store.getState()), [softSkills]);
  });

  it("empties the skills when the fetch fails", () => {
    store.dispatch(
      skillsSlice.actions.fetchSkillsRequested({
        romeCode: "D1102",
      }),
    );

    dependencies.formCompletionGateway.skills$.error(new Error("Bad request"));

    expectToEqual(skillsSelectors.isLoading(store.getState()), false);
    expectToEqual(skillsSelectors.hardSkills(store.getState()), []);
    expectToEqual(skillsSelectors.softSkills(store.getState()), []);
  });
});
