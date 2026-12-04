import {
  getMacroCompetencesOfRomeParamsSchema,
  type MacroCompetenceDto,
} from "shared";
import { useCaseBuilder } from "../../useCaseBuilder";

export type GetMacroCompetencesOfRome = ReturnType<
  typeof makeGetMacroCompetencesOfRome
>;

export const makeGetMacroCompetencesOfRome = useCaseBuilder(
  "GetMacroCompetencesOfRome",
)
  .withInput(getMacroCompetencesOfRomeParamsSchema)
  .withOutput<MacroCompetenceDto[]>()
  .build(({ inputParams: { romeCode }, uow }) =>
    uow.romeRepository.getMacroCompetencesOfRome(romeCode),
  );
