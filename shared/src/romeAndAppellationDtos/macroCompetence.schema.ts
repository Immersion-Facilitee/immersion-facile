import { z } from "zod";
import { zStringMinLength1Max1024 } from "../utils/string.schema";
import type { ZodSchemaWithInputMatchingOutput } from "../zodUtils";
import {
  type GetMacroCompetencesOfRomeParams,
  type MacroCompetenceDto,
  type MacroCompetenceLabel,
  macroCompetenceTypes,
} from "./macroCompetence.dto";
import { codeRomeSchema } from "./romeAndAppellation.schema";

export const macroCompetenceDtoSchema: ZodSchemaWithInputMatchingOutput<MacroCompetenceDto> =
  z.object({
    code: zStringMinLength1Max1024,
    label: zStringMinLength1Max1024,
    type: z.enum(macroCompetenceTypes),
  });

export const macroCompetenceLabelsSchema: ZodSchemaWithInputMatchingOutput<
  MacroCompetenceLabel[]
> = z.array(zStringMinLength1Max1024);

export const macroCompetencesSchema: ZodSchemaWithInputMatchingOutput<
  MacroCompetenceDto[]
> = z.array(macroCompetenceDtoSchema);

export const getMacroCompetencesOfRomeParamsSchema: ZodSchemaWithInputMatchingOutput<GetMacroCompetencesOfRomeParams> =
  z.object({ romeCode: codeRomeSchema });
