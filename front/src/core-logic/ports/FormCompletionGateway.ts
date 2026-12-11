import type { Observable } from "rxjs";
import type {
  AppellationAndRomeDto,
  AppellationSearchInputParams,
  GetSiretEstablishmentDtoResponse,
  RomeCode,
  SiretDto,
  SkillDto,
} from "shared";

export interface FormCompletionGateway {
  isSiretAlreadySaved$(siret: SiretDto): Observable<boolean>;
  getSiretEstablishmentDtoResponse$(
    siret: SiretDto,
  ): Observable<GetSiretEstablishmentDtoResponse>;
  getAppellationDtoMatching$(
    params: AppellationSearchInputParams,
  ): Observable<AppellationAndRomeDto[]>;
  getSkillsOfRome$(romeCode: RomeCode): Observable<SkillDto[]>;
}
