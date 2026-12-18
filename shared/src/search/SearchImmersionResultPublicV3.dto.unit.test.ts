import { expectToEqual } from "../test.helpers";
import { InternalOfferDtoBuilder } from "./InternalOfferDtoBuilder";
import { domainToSearchImmersionResultWithSkillsPublicV3 } from "./SearchImmersionResultPublicV3.dto";

describe("SearchImmersionResultPublicV3 mappers", () => {
  const offerWithSkills = new InternalOfferDtoBuilder()
    .withSkillLabels({
      hardSkillLabels: ["Pétrir la pâte"],
      softSkillLabels: ["Travailler en équipe"],
    })
    .build();

  const offerWithoutSkills = new InternalOfferDtoBuilder().build();

  it("exposes the hard and soft skill labels of a single offer", () => {
    const publicOffer =
      domainToSearchImmersionResultWithSkillsPublicV3(offerWithSkills);

    expectToEqual(publicOffer.hardSkillLabels, ["Pétrir la pâte"]);
    expectToEqual(publicOffer.softSkillLabels, ["Travailler en équipe"]);
  });

  it("does not expose skill labels when the offer has none", () => {
    const publicOffer =
      domainToSearchImmersionResultWithSkillsPublicV3(offerWithoutSkills);

    expect(publicOffer.hardSkillLabels).toBeUndefined();
    expect(publicOffer.softSkillLabels).toBeUndefined();
  });
});
