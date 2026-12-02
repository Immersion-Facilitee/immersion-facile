import { subDays } from "date-fns";
import type {
  GetSiretRequestDto,
  InseeEstablishmentDto,
  SiretDto,
} from "shared";
import { createLogger } from "../../../../utils/logger";
import type { UnitOfWork } from "../../unit-of-work/ports/UnitOfWork";
import type {
  SiretEstablishmentResponseDto,
  SiretGateway,
} from "../ports/SiretGateway";

const logger = createLogger(__filename);

const maxInseeCheckAgeInDays = 1;

export type SiretEstablishmentSources = {
  uow: UnitOfWork;
  siretGateway: SiretGateway;
  now: Date;
};

export const getSiretEstablishment = async (
  { siret, includeClosedEstablishments }: GetSiretRequestDto,
  sources: SiretEstablishmentSources,
): Promise<SiretEstablishmentResponseDto | null> => {
  const inseeEstablishment = await getFreshInseeEstablishment(siret, sources);
  const businessName =
    inseeEstablishment?.commercialName ?? inseeEstablishment?.businessName;

  const isOpenButIncomplete =
    inseeEstablishment?.isOpen && (!businessName || !inseeEstablishment.nafDto);

  if (!inseeEstablishment || isOpenButIncomplete)
    return (
      (await sources.siretGateway.getEstablishmentBySiret(
        siret,
        includeClosedEstablishments,
      )) ?? null
    );

  return includeClosedEstablishments || inseeEstablishment.isOpen
    ? toSiretEstablishment({
        ...inseeEstablishment,
        businessName: businessName ?? "",
      })
    : null;
};

const getFreshInseeEstablishment = async (
  siret: SiretDto,
  { uow, siretGateway, now }: SiretEstablishmentSources,
): Promise<InseeEstablishmentDto | undefined> => {
  const stored = await uow.inseeEstablishmentRepository.getBySiret(siret);
  if (
    stored &&
    stored.lastInseeCheckDate > subDays(now, maxInseeCheckAgeInDays)
  )
    return stored.inseeEstablishment;

  const fetched = await siretGateway
    .getInseeEstablishmentsBySirets([siret])
    .then((inseeEstablishmentsBySiret) => inseeEstablishmentsBySiret[siret])
    .catch((error) => {
      logger.warn({
        siret,
        message: `Could not get insee establishment: ${error}`,
      });
      return undefined;
    });

  if (fetched)
    await uow.inseeEstablishmentRepository.save({
      inseeEstablishments: [fetched],
      checkDate: now,
    });

  return fetched;
};

const toSiretEstablishment = ({
  siret,
  businessName,
  address,
  isOpen,
  nafDto,
  numberEmployeesRange,
}: InseeEstablishmentDto): SiretEstablishmentResponseDto => ({
  siret,
  businessName,
  businessAddress: [
    address.streetNumberAndAddress,
    address.postcode,
    address.city,
  ]
    .filter((addressPart) => addressPart !== "")
    .join(" "),
  isOpen,
  ...(nafDto ? { nafDto } : {}),
  numberEmployeesRange,
});
