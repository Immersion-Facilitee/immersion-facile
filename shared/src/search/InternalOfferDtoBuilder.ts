import type { Builder } from "../Builder";
import type { InternalOfferDto, OfferSkillLabels } from "./Offer.dto";

const defaultInternalOffer: InternalOfferDto = {
  rome: "D1102",
  romeLabel: "Boulangerie - viennoiserie",
  appellations: [
    {
      appellationCode: "11573",
      appellationLabel: "Boulanger / Boulangère",
    },
  ],
  establishmentScore: 10,
  naf: "1071C",
  nafLabel: "Boulangerie et boulangerie-pâtisserie",
  siret: "50851378500131",
  name: "Boulangerie Dupain",
  voluntaryToImmersion: true,
  fitForDisabledWorkers: null,
  locationId: null,
  position: { lat: 44.84, lon: -0.57 },
  address: {
    streetNumberAndAddress: "14 rue de la Paix",
    postcode: "33000",
    departmentCode: "33",
    city: "Bordeaux",
  },
  numberOfEmployeeRange: "10-19",
  remoteWorkMode: "ON_SITE",
  isAvailable: true,
};

export class InternalOfferDtoBuilder implements Builder<InternalOfferDto> {
  constructor(private readonly dto: InternalOfferDto = defaultInternalOffer) {}

  public build(): InternalOfferDto {
    return this.dto;
  }

  public withSkillLabels(
    skillLabels: OfferSkillLabels,
  ): InternalOfferDtoBuilder {
    return new InternalOfferDtoBuilder({ ...this.dto, ...skillLabels });
  }
}
