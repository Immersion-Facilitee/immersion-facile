import { expectToEqual } from "../test.helpers";
import { InternalOfferDtoBuilder } from "./InternalOfferDtoBuilder";
import type { OfferSkillLabels } from "./Offer.dto";
import { internalOfferSchema } from "./Offer.schema";

describe("internalOfferSchema", () => {
  it("accepts an offer without skill labels", () => {
    const offer = new InternalOfferDtoBuilder().build();

    expectToEqual(internalOfferSchema.parse(offer), offer);
  });

  it("accepts an offer with hard and soft skill labels", () => {
    const offerWithSkills = new InternalOfferDtoBuilder()
      .withSkillLabels({
        hardSkillLabels: ["Pétrir la pâte"],
        softSkillLabels: ["Faire preuve de rigueur et de précision"],
      })
      .build();

    expectToEqual(internalOfferSchema.parse(offerWithSkills), offerWithSkills);
  });

  const skillLabelsKeys: (keyof OfferSkillLabels)[] = [
    "hardSkillLabels",
    "softSkillLabels",
  ];

  it.each(skillLabelsKeys)("rejects an empty %s label", (skillLabelsKey) => {
    expect(
      internalOfferSchema.safeParse(
        new InternalOfferDtoBuilder()
          .withSkillLabels({ [skillLabelsKey]: [""] })
          .build(),
      ).success,
    ).toBe(false);
  });
});
