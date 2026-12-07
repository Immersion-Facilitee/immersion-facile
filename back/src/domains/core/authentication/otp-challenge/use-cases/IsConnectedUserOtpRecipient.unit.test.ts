import {
  BadRequestError,
  type ConnectedUser,
  ConnectedUserBuilder,
  expectPromiseToFailWithError,
  expectToEqual,
} from "shared";
import { makeEmailHash } from "../../../../../utils/jwt";
import {
  type IsConnectedUserOtpRecipient,
  makeIsConnectedUserOtpRecipient,
} from "./IsConnectedUserOtpRecipient";

describe("IsConnectedUserOtpRecipient", () => {
  const connectedUser: ConnectedUser = new ConnectedUserBuilder()
    .withEmail("recipient@mail.com")
    .build();

  let isConnectedUserOtpRecipient: IsConnectedUserOtpRecipient;

  beforeEach(() => {
    isConnectedUserOtpRecipient = makeIsConnectedUserOtpRecipient({});
  });

  it("is recipient when the email hash matches the connected user email", async () => {
    expectToEqual(
      await isConnectedUserOtpRecipient.execute(
        { emailHash: makeEmailHash(connectedUser.email) },
        connectedUser,
      ),
      { isRecipient: true },
    );
  });

  it("is not recipient when the email hash matches another email", async () => {
    expectToEqual(
      await isConnectedUserOtpRecipient.execute(
        { emailHash: makeEmailHash("other@mail.com") },
        connectedUser,
      ),
      { isRecipient: false },
    );
  });

  it("rejects an empty email hash", async () => {
    await expectPromiseToFailWithError(
      isConnectedUserOtpRecipient.execute({ emailHash: "" }, connectedUser),
      new BadRequestError(
        "Schema validation failed in usecase IsConnectedUserOtpRecipient. See issues for details.",
        ["emailHash : Ce champ est obligatoire"],
      ),
    );
  });
});
