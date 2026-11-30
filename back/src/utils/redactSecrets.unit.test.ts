import { expectToEqual } from "shared";
import { redactSecrets } from "./redactSecrets";

describe("redactSecrets", () => {
  it("redacts the secrets of an url encoded body", () => {
    expectToEqual(
      redactSecrets(
        "grant_type=password&client_id=my-client&client_secret=my-secret&password=my-password",
      ),
      "grant_type=password&client_id=my-client&client_secret=%5BREDACTED%5D&password=%5BREDACTED%5D",
    );
  });

  it("redacts the secrets of an object body", () => {
    expectToEqual(
      redactSecrets({ client_id: "my-client", client_secret: "my-secret" }),
      { client_id: "my-client", client_secret: "[REDACTED]" },
    );
  });
});
