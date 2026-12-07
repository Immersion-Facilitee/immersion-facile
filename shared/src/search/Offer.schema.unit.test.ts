import { expectToEqual } from "../test.helpers";
import type { InternalOfferDto, OfferSkillLabels } from "./Offer.dto";
import { internalOfferSchema } from "./Offer.schema";

describe("internalOfferSchema", () => {
  const offer: InternalOfferDto = {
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

  it("accepts an offer without skill labels", () => {
    expectToEqual(internalOfferSchema.parse(offer), offer);
  });

  it("accepts an offer with hard and soft skill labels", () => {
    const offerWithSkills: InternalOfferDto = {
      ...offer,
      hardSkillLabels: ["Pétrir la pâte"],
      softSkillLabels: ["Faire preuve de rigueur et de précision"],
    };

    expectToEqual(internalOfferSchema.parse(offerWithSkills), offerWithSkills);
  });

  const skillLabelsKeys: (keyof OfferSkillLabels)[] = [
    "hardSkillLabels",
    "softSkillLabels",
  ];

  it.each(skillLabelsKeys)("rejects an empty %s label", (skillLabelsKey) => {
    expect(
      internalOfferSchema.safeParse({ ...offer, [skillLabelsKey]: [""] })
        .success,
    ).toBe(false);
  });
});
