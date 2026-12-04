import { expectToEqual, type MacroCompetenceDto } from "shared";
import { macroCompetencesSelectors } from "src/core-logic/domain/macroCompetences/macroCompetences.selectors";
import { macroCompetencesSlice } from "src/core-logic/domain/macroCompetences/macroCompetences.slice";
import {
  createTestStore,
  type TestDependencies,
} from "src/core-logic/storeConfig/createTestStore";
import type { ReduxStore } from "src/core-logic/storeConfig/store";

const hardSkills: MacroCompetenceDto = {
  code: "300001",
  label: "Préparer des produits alimentaires",
  type: "MACRO-SAVOIR-FAIRE",
};

const softSkills: MacroCompetenceDto = {
  code: "400001",
  label: "Travailler en équipe",
  type: "MACRO-SAVOIR-ETRE-PROFESSIONNEL",
};

describe("macroCompetences epic", () => {
  let store: ReduxStore;
  let dependencies: TestDependencies;

  beforeEach(() => {
    ({ store, dependencies } = createTestStore());
  });

  it("fetches the macro competences of a rome and splits them by type", () => {
    store.dispatch(
      macroCompetencesSlice.actions.fetchMacroCompetencesRequested({
        romeCode: "D1102",
      }),
    );
    expectToEqual(macroCompetencesSelectors.isLoading(store.getState()), true);

    dependencies.formCompletionGateway.macroCompetences$.next([
      hardSkills,
      softSkills,
    ]);

    expectToEqual(macroCompetencesSelectors.isLoading(store.getState()), false);
    expectToEqual(macroCompetencesSelectors.hardSkills(store.getState()), [
      hardSkills,
    ]);
    expectToEqual(macroCompetencesSelectors.softSkills(store.getState()), [
      softSkills,
    ]);
  });

  it("empties the macro competences when the fetch fails", () => {
    store.dispatch(
      macroCompetencesSlice.actions.fetchMacroCompetencesRequested({
        romeCode: "D1102",
      }),
    );

    dependencies.formCompletionGateway.macroCompetences$.error(
      new Error("Bad request"),
    );

    expectToEqual(macroCompetencesSelectors.isLoading(store.getState()), false);
    expectToEqual(macroCompetencesSelectors.hardSkills(store.getState()), []);
    expectToEqual(macroCompetencesSelectors.softSkills(store.getState()), []);
  });
});
