import { subHours } from "date-fns";
import type { GetSiretRequestDto, InseeEstablishmentDto } from "shared";
import type { TimeGateway } from "../../time-gateway/ports/TimeGateway";
import type { UnitOfWork } from "../../unit-of-work/ports/UnitOfWork";
import type {
  SiretEstablishmentResponseDto,
  SiretGateway,
} from "../ports/SiretGateway";

const maxInseeCheckAgeInHours = 24;

export type SiretEstablishmentDependencies = {
  uow: UnitOfWork;
  siretGateway: SiretGateway;
  timeGateway: TimeGateway;
};

export const getAndSaveSiretEstablishment = async (
  { siret, includeClosedEstablishments }: GetSiretRequestDto,
  { uow, siretGateway, timeGateway }: SiretEstablishmentDependencies,
): Promise<SiretEstablishmentResponseDto | null> => {
  const stored = await uow.inseeEstablishmentRepository.getBySiret(siret);
  const storedEstablishment =
    stored &&
    stored.lastInseeCheckDate >
      subHours(timeGateway.now(), maxInseeCheckAgeInHours)
      ? toSiretEstablishment(stored.inseeEstablishment)
      : undefined;

  if (storedEstablishment)
    return keepIfOpenOrClosedIncluded(
      storedEstablishment,
      includeClosedEstablishments,
    );

  const fetched = await siretGateway.getEstablishmentBySiret(siret, true);
  if (!fetched) return null;

  const { inseeEstablishment, ...siretEstablishment } = fetched;
  if (inseeEstablishment)
    await uow.inseeEstablishmentRepository.save({
      inseeEstablishments: [inseeEstablishment],
      checkDate: timeGateway.now(),
    });

  return keepIfOpenOrClosedIncluded(
    (inseeEstablishment && toSiretEstablishment(inseeEstablishment)) ??
      siretEstablishment,
    includeClosedEstablishments,
  );
};

const keepIfOpenOrClosedIncluded = (
  siretEstablishment: SiretEstablishmentResponseDto,
  includeClosedEstablishments: boolean | undefined,
): SiretEstablishmentResponseDto | null =>
  includeClosedEstablishments || siretEstablishment.isOpen
    ? siretEstablishment
    : null;

const toSiretEstablishment = ({
  siret,
  businessName,
  commercialName,
  address,
  isOpen,
  nafDto,
  numberEmployeesRange,
}: InseeEstablishmentDto): SiretEstablishmentResponseDto | undefined => {
  const displayedName = commercialName ?? businessName;
  if (!displayedName) return;

  return {
    siret,
    businessName: displayedName,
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
  };
};
