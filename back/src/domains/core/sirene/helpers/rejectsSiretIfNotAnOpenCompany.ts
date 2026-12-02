import { errors } from "shared";
import {
  getSiretEstablishment,
  type SiretEstablishmentSources,
} from "./getSiretEstablishment";

export const rejectsSiretIfNotAnOpenCompany = async (
  sources: SiretEstablishmentSources,
  siret: string,
) => {
  const siretEstablishment = await getSiretEstablishment(
    { siret, includeClosedEstablishments: true },
    sources,
  );
  if (!siretEstablishment) throw errors.siretApi.notFound({ siret });

  if (!siretEstablishment.isOpen)
    throw errors.establishment.missingOrClosed({ siret });
};
