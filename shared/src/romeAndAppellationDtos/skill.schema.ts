import { z } from "zod";
import { zStringMinLength1Max1024 } from "../utils/string.schema";
import type { ZodSchemaWithInputMatchingOutput } from "../zodUtils";
import { codeRomeSchema } from "./romeAndAppellation.schema";
import {
  ftSkillKinds,
  type GetSkillsOfRomeParams,
  type SkillDto,
  type SkillLabel,
} from "./skill.dto";

export const skillDtoSchema: ZodSchemaWithInputMatchingOutput<SkillDto> =
  z.object({
    code: zStringMinLength1Max1024,
    label: zStringMinLength1Max1024,
    type: z.enum(ftSkillKinds),
  });

export const skillLabelsSchema: ZodSchemaWithInputMatchingOutput<SkillLabel[]> =
  z.array(zStringMinLength1Max1024);

export const skillsSchema: ZodSchemaWithInputMatchingOutput<SkillDto[]> =
  z.array(skillDtoSchema);

export const getSkillsOfRomeParamsSchema: ZodSchemaWithInputMatchingOutput<GetSkillsOfRomeParams> =
  z.object({ romeCode: codeRomeSchema });
