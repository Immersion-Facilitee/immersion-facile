import { subMonths } from "date-fns";
import type { ConventionActorRole } from "../role/role.dto";
import { expectToEqual } from "../test.helpers";
import { ConventionDtoBuilder } from "./ConventionDtoBuilder";
import {
  defaultMonthsThresholdForConventionsListing,
  getConventionRolesByEmail,
  isConventionArchived,
} from "./convention";

describe("getConventionRolesByEmail", () => {
  const convention = new ConventionDtoBuilder()
    .withBeneficiaryEmail("beneficiary@email.fr")
    .withBeneficiaryRepresentative({
      email: "representative@email.fr",
      firstName: "Jeanne",
      lastName: "Dupont",
      phone: "+33600000001",
      role: "beneficiary-representative",
    })
    .withBeneficiaryCurrentEmployer({
      email: "employer@email.fr",
      firstName: "Paul",
      lastName: "Martin",
      phone: "+33600000002",
      role: "beneficiary-current-employer",
      job: "Responsable",
      businessName: "Employeur actuel",
      businessSiret: "12345678901234",
      businessAddress: "1 rue de Paris",
    })
    .withEstablishmentRepresentativeEmail("same@email.fr")
    .withEstablishmentTutorEmail("same@email.fr")
    .build();

  it.each<{ email: string; expected: ConventionActorRole[] }>([
    {
      email: "beneficiary@email.fr",
      expected: ["beneficiary"],
    },
    {
      email: "representative@email.fr",
      expected: ["beneficiary-representative"],
    },
    {
      email: "employer@email.fr",
      expected: ["beneficiary-current-employer"],
    },
    {
      email: "same@email.fr",
      expected: ["establishment-representative", "establishment-tutor"],
    },
  ])("returns $expected for $email", ({ email, expected }) => {
    expectToEqual(getConventionRolesByEmail(convention, email), expected);
  });

  it("returns an empty list when the email is not on the convention", () => {
    expectToEqual(
      getConventionRolesByEmail(convention, "unknown@email.fr"),
      [],
    );
  });
});

describe("isConventionArchived", () => {
  const now = new Date("2026-09-01T10:10:00.000Z");

  it.each([
    {
      monthsAgo: defaultMonthsThresholdForConventionsListing + 1,
      expected: true,
    },
    {
      monthsAgo: defaultMonthsThresholdForConventionsListing - 1,
      expected: false,
    },
    {
      monthsAgo: defaultMonthsThresholdForConventionsListing,
      expected: false,
    },
  ])(
    "returns $expected when dateEnd is $monthsAgo months ago",
    ({ monthsAgo, expected }) => {
      const dateEnd = subMonths(now, monthsAgo).toISOString();

      expectToEqual(isConventionArchived({ dateEnd, now }), expected);
    },
  );
});
