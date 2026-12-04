import { filter, map, switchMap } from "rxjs";
import { macroCompetencesSlice } from "src/core-logic/domain/macroCompetences/macroCompetences.slice";
import { catchEpicError } from "src/core-logic/storeConfig/catchEpicError";
import type {
  ActionOfSlice,
  AppEpic,
} from "src/core-logic/storeConfig/redux.helpers";

type MacroCompetencesAction = ActionOfSlice<typeof macroCompetencesSlice>;

type MacroCompetencesEpic = AppEpic<MacroCompetencesAction>;

const fetchMacroCompetencesEpic: MacroCompetencesEpic = (
  action$,
  _state$,
  { formCompletionGateway },
) =>
  action$.pipe(
    filter(macroCompetencesSlice.actions.fetchMacroCompetencesRequested.match),
    switchMap((action) =>
      formCompletionGateway
        .getMacroCompetencesOfRome$(action.payload.romeCode)
        .pipe(
          map(macroCompetencesSlice.actions.fetchMacroCompetencesSucceeded),
          catchEpicError(() =>
            macroCompetencesSlice.actions.fetchMacroCompetencesFailed(),
          ),
        ),
    ),
  );

export const macroCompetencesEpics = [fetchMacroCompetencesEpic];
