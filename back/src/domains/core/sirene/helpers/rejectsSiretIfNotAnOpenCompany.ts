import { errors, type SiretDto } from "shared";
import {
  getAndSaveSiretEstablishment,
  type SiretEstablishmentDependencies,
} from "./getAndSaveSiretEstablishment";

export const rejectsSiretIfNotAnOpenCompany = async (
  dependencies: SiretEstablishmentDependencies,
  siret: SiretDto,
): Promise<void> => {
  const siretEstablishment = await getAndSaveSiretEstablishment(
    { siret, includeClosedEstablishments: true },
    dependencies,
  );
  if (!siretEstablishment) throw errors.siretApi.notFound({ siret });

  if (!siretEstablishment.isOpen)
    throw errors.establishment.missingOrClosed({ siret });
};
