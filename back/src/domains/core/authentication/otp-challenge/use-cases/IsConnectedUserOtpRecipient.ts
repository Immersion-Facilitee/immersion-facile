import {
  type ConnectedUser,
  type ConnectedUserOtpRecipientCheck,
  type IsConnectedUserOtpRecipientQueryParams,
  isConnectedUserOtpRecipientQueryParamsSchema,
} from "shared";
import { makeEmailHash } from "../../../../../utils/jwt";
import { useCaseBuilder } from "../../../useCaseBuilder";

export type IsConnectedUserOtpRecipient = ReturnType<
  typeof makeIsConnectedUserOtpRecipient
>;

export const makeIsConnectedUserOtpRecipient = useCaseBuilder(
  "IsConnectedUserOtpRecipient",
)
  .notTransactional()
  .withInput<IsConnectedUserOtpRecipientQueryParams>(
    isConnectedUserOtpRecipientQueryParamsSchema,
  )
  .withOutput<ConnectedUserOtpRecipientCheck>()
  .withCurrentUser<ConnectedUser>()
  .build(
    async ({
      inputParams,
      currentUser,
    }): Promise<ConnectedUserOtpRecipientCheck> => ({
      isRecipient: makeEmailHash(currentUser.email) === inputParams.emailHash,
    }),
  );
