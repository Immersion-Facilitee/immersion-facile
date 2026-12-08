import { subMonths } from "date-fns";
import type { ConventionActorRole } from "../role/role.dto";
import { expectToEqual } from "../test.helpers";
import { ConventionDtoBuilder } from "./ConventionDtoBuilder";
import {
  defaultMonthsThresholdForConventionsListing,
  getConventionRolesByEmail,
  getRolesOnUpdatedConventionByInitialRole,
  isConventionArchived,
} from "./convention";
import type { ConventionDto } from "./convention.dto";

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

describe("getRolesOnUpdatedConventionByInitialRole", () => {
  const initialConvention = new ConventionDtoBuilder()
    .withBeneficiaryEmail("beneficiary@email.fr")
    .withEstablishmentRepresentativeEmail("rep@email.fr")
    .withEstablishmentTutorEmail("tutor@email.fr")
    .build();

  const updatedConventionWithTutorAlsoRep = new ConventionDtoBuilder()
    .withBeneficiaryEmail("other@email.fr")
    .withEstablishmentRepresentativeEmail("tutor@email.fr")
    .withEstablishmentTutorEmail("tutor@email.fr")
    .build();

  const updatedConventionWithNewActors = new ConventionDtoBuilder()
    .withBeneficiaryEmail("new-beneficiary@email.fr")
    .withEstablishmentRepresentativeEmail("new-rep@email.fr")
    .withEstablishmentTutorEmail("new-tutor@email.fr")
    .build();

  it.each<{
    caseName: string;
    role: ConventionActorRole;
    initialConvention: ConventionDto;
    updatedConvention: ConventionDto;
    expected: ConventionActorRole[];
  }>([
    {
      caseName: "actor email is unchanged",
      role: "beneficiary",
      initialConvention,
      updatedConvention: initialConvention,
      expected: ["beneficiary"],
    },
    {
      caseName: "initial actor email has several roles on updated convention",
      role: "establishment-tutor",
      initialConvention,
      updatedConvention: updatedConventionWithTutorAlsoRep,
      expected: ["establishment-representative", "establishment-tutor"],
    },
    {
      caseName: "initial actor email is no longer on updated convention",
      role: "establishment-representative",
      initialConvention,
      updatedConvention: updatedConventionWithNewActors,
      expected: [],
    },
    {
      caseName: "initial role has no email on the convention",
      role: "beneficiary-representative",
      initialConvention,
      updatedConvention: initialConvention,
      expected: [],
    },
  ])(
    "returns $expected when $caseName",
    ({ role, initialConvention, updatedConvention, expected }) => {
      expectToEqual(
        getRolesOnUpdatedConventionByInitialRole({
          role,
          initialConvention,
          updatedConvention,
        }),
        expected,
      );
    },
  );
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
