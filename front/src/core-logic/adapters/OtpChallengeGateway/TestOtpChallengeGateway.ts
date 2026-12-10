import { type Observable, Subject } from "rxjs";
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
import type { OtpChallengeGateway } from "src/core-logic/ports/OtpChallengeGateway";

export class TestOtpChallengeGateway implements OtpChallengeGateway {
  public maskedOtpRecipientResponse$ = new Subject<MaskedOtpRecipients>();
  public requestOtpChallengeResponse$ = new Subject<void>();
  public verifyOtpChallengeResponse$ = new Subject<ActiveOtpSession>();
  public verifyOtpChallengeCallCount = 0;
  public otpSessionResponse$ = new Subject<ActiveOtpSession | null>();
  public isConnectedUserOtpRecipientResponse$ = new Subject<boolean>();

  public getMaskedOtpRecipient$(_jwt: OtpJwt): Observable<MaskedOtpRecipients> {
    return this.maskedOtpRecipientResponse$;
  }

  public requestOtpChallenge$(
    _params: RequestOtpChallengeDto,
    _jwt: OtpJwt,
  ): Observable<void> {
    return this.requestOtpChallengeResponse$;
  }

  public verifyOtpChallenge$(
    _params: VerifyOtpChallengeDto,
    _jwt: OtpJwt,
  ): Observable<ActiveOtpSession> {
    this.verifyOtpChallengeCallCount++;
    return this.verifyOtpChallengeResponse$;
  }

  public getOtpSession$(
    _params: GetOtpSessionQueryParams,
  ): Observable<ActiveOtpSession | null> {
    return this.otpSessionResponse$;
  }

  public isConnectedUserOtpRecipient$(
    _params: IsConnectedUserOtpRecipientQueryParams,
    _connectedUserJwt: ConnectedUserJwt,
  ): Observable<boolean> {
    return this.isConnectedUserOtpRecipientResponse$;
  }
}
