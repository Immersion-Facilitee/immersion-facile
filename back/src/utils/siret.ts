import {
  errors,
  type NafDto,
  type NumberEmployeesRange,
  type SiretDto,
} from "shared";
import {
  getSiretEstablishment,
  type SiretEstablishmentDependencies,
} from "../domains/core/sirene/helpers/getSiretEstablishment";

export type NafAndNumberOfEmpolyee = {
  nafDto: NafDto;
  numberEmployeesRange: NumberEmployeesRange;
};

export const getNafAndNumberOfEmployee = async (
  dependencies: SiretEstablishmentDependencies,
  siret: SiretDto,
): Promise<NafAndNumberOfEmpolyee> => {
  const siretEstablishment = await getSiretEstablishment(
    { siret },
    dependencies,
  );

  if (!siretEstablishment) throw errors.siretApi.notFound({ siret });

  if (
    !siretEstablishment.nafDto ||
    siretEstablishment.numberEmployeesRange === undefined
  )
    throw new Error(
      `Some field from siret gateway are missing for establishment with siret ${siret} : nafDto=${siretEstablishment.nafDto}; numberEmployeesRange=${siretEstablishment.numberEmployeesRange}`,
    );

  return {
    nafDto: siretEstablishment.nafDto,
    numberEmployeesRange: siretEstablishment.numberEmployeesRange,
  };
};
