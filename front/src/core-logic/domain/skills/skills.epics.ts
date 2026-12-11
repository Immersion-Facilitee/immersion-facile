import { filter, map, switchMap } from "rxjs";
import { skillsSlice } from "src/core-logic/domain/skills/skills.slice";
import { catchEpicError } from "src/core-logic/storeConfig/catchEpicError";
import type {
  ActionOfSlice,
  AppEpic,
} from "src/core-logic/storeConfig/redux.helpers";

type SkillsAction = ActionOfSlice<typeof skillsSlice>;

type SkillsEpic = AppEpic<SkillsAction>;

const fetchSkillsEpic: SkillsEpic = (
  action$,
  _state$,
  { formCompletionGateway },
) =>
  action$.pipe(
    filter(skillsSlice.actions.fetchSkillsRequested.match),
    switchMap((action) =>
      formCompletionGateway.getSkillsOfRome$(action.payload.romeCode).pipe(
        map(skillsSlice.actions.fetchSkillsSucceeded),
        catchEpicError(() => skillsSlice.actions.fetchSkillsFailed()),
      ),
    ),
  );

export const skillsEpics = [fetchSkillsEpic];
