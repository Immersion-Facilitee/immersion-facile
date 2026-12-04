import type { Observable } from "rxjs";
import type {
  AppellationAndRomeDto,
  AppellationSearchInputParams,
  GetSiretEstablishmentDtoResponse,
  MacroCompetenceDto,
  RomeCode,
  SiretDto,
} from "shared";

export interface FormCompletionGateway {
  isSiretAlreadySaved$(siret: SiretDto): Observable<boolean>;
  getSiretEstablishmentDtoResponse$(
    siret: SiretDto,
  ): Observable<GetSiretEstablishmentDtoResponse>;
  getAppellationDtoMatching$(
    params: AppellationSearchInputParams,
  ): Observable<AppellationAndRomeDto[]>;
  getMacroCompetencesOfRome$(
    romeCode: RomeCode,
  ): Observable<MacroCompetenceDto[]>;
}
