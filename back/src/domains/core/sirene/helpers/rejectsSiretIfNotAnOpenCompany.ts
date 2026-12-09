import { errors, type SiretDto } from "shared";
import {
  getSiretEstablishment,
  type SiretEstablishmentDependencies,
} from "./getSiretEstablishment";

export const rejectsSiretIfNotAnOpenCompany = async (
  dependencies: SiretEstablishmentDependencies,
  siret: SiretDto,
): Promise<void> => {
  const siretEstablishment = await getSiretEstablishment(
    { siret, includeClosedEstablishments: true },
    dependencies,
  );
  if (!siretEstablishment) throw errors.siretApi.notFound({ siret });

  if (!siretEstablishment.isOpen)
    throw errors.establishment.missingOrClosed({ siret });
};
