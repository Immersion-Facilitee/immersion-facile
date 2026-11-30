import { expectToEqual } from "shared";
import { redactedValue, redactSecrets } from "./redactSecrets";

describe("redactSecrets", () => {
  it("redacts the secrets of an url encoded token request body", () => {
    expectToEqual(
      redactSecrets(
        new URLSearchParams({
          grant_type: "password",
          client_id: "my-client",
          client_secret: "my-secret",
          username: "admin@immersion-facile.beta.gouv.fr",
          password: "my-password",
        }).toString(),
      ),
      new URLSearchParams({
        grant_type: "password",
        client_id: "my-client",
        client_secret: redactedValue,
        username: "admin@immersion-facile.beta.gouv.fr",
        password: redactedValue,
      }).toString(),
    );
  });

  it("redacts nested secret keys of objects, including authorization headers", () => {
    expectToEqual(
      redactSecrets({
        headers: {
          Authorization: "Bearer my-token",
          Accept: "application/json",
        },
        body: { client_secret: "my-secret", items: [{ apiKey: "my-key" }] },
        queryParams: { siret: "12345678901234" },
      }),
      {
        headers: { Authorization: redactedValue, Accept: "application/json" },
        body: {
          client_secret: redactedValue,
          items: [{ apiKey: redactedValue }],
        },
        queryParams: { siret: "12345678901234" },
      },
    );
  });

  it("keeps values without secrets unchanged", () => {
    expectToEqual(
      redactSecrets("q=siret:12345678901234&nombre=1000"),
      "q=siret:12345678901234&nombre=1000",
    );
    expectToEqual(redactSecrets(42), 42);
    expectToEqual(redactSecrets(null), null);
  });
});
