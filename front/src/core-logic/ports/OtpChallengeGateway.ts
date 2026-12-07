import type { Observable } from "rxjs";
import type {
  ActiveOtpSession,
  ConnectedUserJwt,
  GetOtpSessionQueryParams,
  IsConnectedUserOtpRecipientQueryParams,
  MaskedOtpRecipients,
  OtpJwt,
  RequestOtpChallengeDto,
  VerifyOtpChallengeDto,
} from "shared";

export interface OtpChallengeGateway {
  getMaskedOtpRecipient$(jwt: OtpJwt): Observable<MaskedOtpRecipients>;
  requestOtpChallenge$(
    params: RequestOtpChallengeDto,
    jwt: OtpJwt,
  ): Observable<void>;
  verifyOtpChallenge$(
    params: VerifyOtpChallengeDto,
    jwt: OtpJwt,
  ): Observable<ActiveOtpSession>;
  getOtpSession$(
    params: GetOtpSessionQueryParams,
  ): Observable<ActiveOtpSession | null>;
  isConnectedUserOtpRecipient$(
    params: IsConnectedUserOtpRecipientQueryParams,
    connectedUserJwt: ConnectedUserJwt,
  ): Observable<boolean>;
}
