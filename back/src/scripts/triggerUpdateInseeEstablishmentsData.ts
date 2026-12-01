import "./instrumentSentryCron";
import { triggerUpdateInseeEstablishmentsDataScript } from "./scheduledScripts/updateInseeEstablishmentsDataScript";

triggerUpdateInseeEstablishmentsDataScript({ exitOnFinish: true });
