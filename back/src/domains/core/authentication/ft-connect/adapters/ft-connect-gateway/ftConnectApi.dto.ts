import type { DateString, ZodSchemaWithInputMatchingOutput } from "shared";
import { z } from "zod";
import type { OAuthNonce } from "../../../connected-user/entities/OngoingOAuth";
import type { BearerToken } from "../../dto/BearerToken";
import type { FtConnectAdvisorsKind } from "../../dto/FtConnectAdvisor.dto";

export type ExternalAccessToken = {
  access_token: string;
  expires_in: number;
  id_token: string;
  nonce: OAuthNonce;
};

// External contract from https://pole-emploi.io/data/api/pole-emploi-connect
export type ExternalFtConnectUser = {
  email?: string;
  family_name: string;
  gender: "male" | "female";
  given_name: string;
  idIdentiteExterne: string;
  sub: string;
};

// External contract from https://pole-emploi.io/data/api/pole-emploi-connect/statut
export type ExternalFtConnectStatut = {
  codeStatutIndividu: "0" | "1";
  libelleStatutIndividu: "Non demandeur d’emploi" | "Demandeur d’emploi";
};

// External contract from https://pole-emploi.io/data/api/conseillers
export type ExternalFtConnectAdvisor = {
  nom: string;
  prenom: string;
  civilite: "1" | "2";
  mail: string;
  type: FtConnectAdvisorsKind;
};

// External contract from https://francetravail.io/produits-partages/catalogue/france-travail-connect/date-naissance/documentation#/api-reference/paths/etat-civil/get
export type ExternalFtConnectBirthDate = {
  dateDeNaissance: DateString;
};

// External contract from https://francetravail.io/produits-partages/catalogue/france-travail-connect/coordonnees/documentation#/api-reference/paths/coordonnees/get
export type ExternalFtConnectContactDetails = {
  adresse1?: string;
  adresse2?: string;
  adresse3?: string;
  adresse4?: string;
  codePostal?: string;
  codeINSEE?: string;
  libelleCommune?: string;
  codePays?: string;
  libellePays?: string;
  nom: string;
  prenom: string;
  email: string;
  telephone1?: string;
  telephone2?: string;
  statutValidationEmail: string;
};

// External contract from https://pole-emploi.io/data/documentation/utilisation-api-pole-emploi/generer-access-token
export type ExternalFtConnectOAuthGrantPayload = {
  response_type: string;
  client_id: string;
  realm: string;
  redirect_uri: string;
  scope: string;
  state: string;
  nonce: string;
};

export type FtConnectHeaders = {
  "Content-Type": "application/json";
  Accept: "application/json";
  Authorization: BearerToken;
};

type FtConnectAccessTokenHeaders = {
  "Content-Type": "application/x-www-form-urlencoded";
};
export const ftConnectAccessTokenHeadersSchema: ZodSchemaWithInputMatchingOutput<FtConnectAccessTokenHeaders> =
  z
    .object({
      "Content-Type": z.literal("application/x-www-form-urlencoded"),
    })
    .loose();
