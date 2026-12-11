import { getSkillsOfRomeParamsSchema, type SkillDto } from "shared";
import { useCaseBuilder } from "../../useCaseBuilder";

export type GetSkillsOfRome = ReturnType<typeof makeGetSkillsOfRome>;

export const makeGetSkillsOfRome = useCaseBuilder("GetSkillsOfRome")
  .withInput(getSkillsOfRomeParamsSchema)
  .withOutput<SkillDto[]>()
  .build(({ inputParams: { romeCode }, uow }) =>
    uow.romeRepository.getSkillsOfRome(romeCode),
  );
