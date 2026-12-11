import { uniq } from "ramda";
import {
  type AppellationCode,
  type EstablishmentFormOffer,
  errors,
  type FTSkillKind,
  type RomeCode,
  type SkillCode,
  type SkillDto,
} from "shared";
import type { UnitOfWork } from "../../core/unit-of-work/ports/UnitOfWork";
import type { OfferEntity } from "../entities/OfferEntity";

export const makeValidatedOffers = async (
  uow: UnitOfWork,
  offers: EstablishmentFormOffer[],
): Promise<EstablishmentFormOffer[]> => {
  const validatedOffers = await withAppellationAndRomeFromRepository(
    uow,
    offers,
  );
  await throwIfSkillsAreNotInRome(
    uow,
    validatedOffers.map((offer) => toOfferWithAddedSkills(offer, [])),
  );
  return validatedOffers;
};

export const throwIfAddedOfferSkillsAreNotInRome = async (
  uow: UnitOfWork,
  offers: EstablishmentFormOffer[],
  existingOffers: OfferEntity[],
): Promise<void> => {
  const offersWithAddedSkills = offers.filter((offer) =>
    hasAddedSkills(toOfferWithAddedSkills(offer, existingOffers)),
  );
  if (offersWithAddedSkills.length === 0) return;

  const offersWithRomeFromRepository =
    await withAppellationAndRomeFromRepository(uow, offersWithAddedSkills);

  await throwIfSkillsAreNotInRome(
    uow,
    offersWithRomeFromRepository.map((offer) =>
      toOfferWithAddedSkills(offer, existingOffers),
    ),
  );
};

type OfferWithAddedSkills = {
  appellationCode: AppellationCode;
  romeCode: RomeCode;
  addedHardSkills: SkillCode[];
  addedSoftSkills: SkillCode[];
};

const withAppellationAndRomeFromRepository = async (
  uow: UnitOfWork,
  offers: EstablishmentFormOffer[],
): Promise<EstablishmentFormOffer[]> => {
  const appellations =
    await uow.romeRepository.getAppellationAndRomeDtosFromAppellationCodesIfExist(
      offers.map(({ appellationCode }) => appellationCode),
    );

  return offers.map(
    ({
      appellationCode,
      remoteWorkMode,
      immersionActivities,
      hardSkills,
      softSkills,
    }) => {
      const appellationAndRome = appellations.find(
        (appellation) => appellation.appellationCode === appellationCode,
      );
      if (!appellationAndRome)
        throw errors.rome.missingAppellation({ appellationCode });
      return {
        ...appellationAndRome,
        remoteWorkMode,
        immersionActivities,
        hardSkills,
        softSkills,
      };
    },
  );
};

const toOfferWithAddedSkills = (
  {
    appellationCode,
    romeCode,
    hardSkills = [],
    softSkills = [],
  }: EstablishmentFormOffer,
  existingOffers: OfferEntity[],
): OfferWithAddedSkills => {
  const existingOffer = existingOffers.find(
    (offer) => offer.appellationCode === appellationCode,
  );
  return {
    appellationCode,
    romeCode,
    addedHardSkills: hardSkills.filter(
      (code) => !existingOffer?.hardSkills?.includes(code),
    ),
    addedSoftSkills: softSkills.filter(
      (code) => !existingOffer?.softSkills?.includes(code),
    ),
  };
};

const hasAddedSkills = ({
  addedHardSkills,
  addedSoftSkills,
}: OfferWithAddedSkills): boolean =>
  addedHardSkills.length > 0 || addedSoftSkills.length > 0;

const throwIfSkillsAreNotInRome = async (
  uow: UnitOfWork,
  offers: OfferWithAddedSkills[],
): Promise<void> => {
  const offersWithAddedSkills = offers.filter(hasAddedSkills);
  if (offersWithAddedSkills.length === 0) return;

  const skillsByRomeCode = new Map(
    await Promise.all(
      uniq(offersWithAddedSkills.map(({ romeCode }) => romeCode)).map(
        async (romeCode): Promise<[RomeCode, SkillDto[]]> => [
          romeCode,
          await uow.romeRepository.getSkillsOfRome(romeCode),
        ],
      ),
    ),
  );

  for (const {
    appellationCode,
    romeCode,
    addedHardSkills,
    addedSoftSkills,
  } of offersWithAddedSkills) {
    const skillsOfRome = skillsByRomeCode.get(romeCode) ?? [];
    const isNotInRomeWithType = (type: FTSkillKind, code: SkillCode): boolean =>
      !skillsOfRome.some((skill) => skill.code === code && skill.type === type);

    const skillCodesNotInRome = [
      ...addedHardSkills.filter((code) =>
        isNotInRomeWithType("MACRO-SAVOIR-FAIRE", code),
      ),
      ...addedSoftSkills.filter((code) =>
        isNotInRomeWithType("MACRO-SAVOIR-ETRE-PROFESSIONNEL", code),
      ),
    ];

    if (skillCodesNotInRome.length > 0)
      throw errors.rome.offerSkillsNotInRome({
        appellationCode,
        skillCodes: skillCodesNotInRome,
      });
  }
};
