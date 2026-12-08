import {
  fromPersistedPersonNames,
  toPersistedPersonNames,
} from "./persistedPersonName";

const signatory = {
  role: "beneficiary",
  email: "beneficiary@email.fr",
  phone: "+33123456780",
  firstName: "Esteban",
  lastName: "Ocon",
};

describe("persisted person names", () => {
  it("stores name-only objects with lowercase keys and reads them back as camelCase", () => {
    const validators = {
      agencyCounsellor: { firstName: "Billy", lastName: "Idol" },
      agencyValidator: { firstName: "John", lastName: "Doe" },
    };

    const persisted: unknown = toPersistedPersonNames(validators);

    expect(persisted).toEqual({
      agencyCounsellor: { firstname: "Billy", lastname: "Idol" },
      agencyValidator: { firstname: "John", lastname: "Doe" },
    });
    expect(fromPersistedPersonNames(persisted)).toEqual(validators);
  });

  it("keeps actor names camelCase inside a convention payload", () => {
    const payload = {
      convention: {
        signatories: { beneficiary: signatory },
        agencyReferent: { firstName: "Fredy", lastName: "L'ACCOMPAGNATEUR" },
        validators: {
          agencyValidator: { firstName: "John", lastName: "Doe" },
        },
      },
      triggeredBy: null,
    };

    const persisted: unknown = toPersistedPersonNames(payload);

    expect(persisted).toEqual({
      convention: {
        signatories: { beneficiary: signatory },
        agencyReferent: { firstname: "Fredy", lastname: "L'ACCOMPAGNATEUR" },
        validators: {
          agencyValidator: { firstname: "John", lastname: "Doe" },
        },
      },
      triggeredBy: null,
    });
  });

  it("stores establishment exchange names with lowercase keys", () => {
    const discussion = {
      exchanges: [
        {
          sender: "establishment",
          firstName: "Ada",
          lastName: "Lovelace",
          email: "ada@example.com",
          subject: "Réponse",
          message: "Bonjour",
        },
        {
          sender: "potentialBeneficiary",
          subject: "Demande",
          message: "Bonjour",
        },
      ],
    };

    const persisted: unknown = toPersistedPersonNames(discussion);

    expect(persisted).toEqual({
      exchanges: [
        {
          sender: "establishment",
          firstname: "Ada",
          lastname: "Lovelace",
          email: "ada@example.com",
          subject: "Réponse",
          message: "Bonjour",
        },
        {
          sender: "potentialBeneficiary",
          subject: "Demande",
          message: "Bonjour",
        },
      ],
    });
  });

  it("reads a counsellor name event stored with lowercase keys", () => {
    const domain: unknown = fromPersistedPersonNames({
      conventionId: "convention-id",
      firstname: "Ali",
      lastname: "Baba",
      triggeredBy: { kind: "connected-user", userId: "user-id" },
    });

    expect(domain).toEqual({
      conventionId: "convention-id",
      firstName: "Ali",
      lastName: "Baba",
      triggeredBy: { kind: "connected-user", userId: "user-id" },
    });
  });

  it("leaves null and undefined unchanged", () => {
    expect(toPersistedPersonNames(null)).toBeNull();
    expect(fromPersistedPersonNames(undefined)).toBeUndefined();
  });
});
