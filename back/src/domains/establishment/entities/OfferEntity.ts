import type {
  ImmersionActivities,
  RemoteWorkMode,
  RomeCode,
  SpecialConditions,
} from "shared";

export type OfferEntity = {
  appellationCode: string;
  appellationLabel: string;
  remoteWorkMode: RemoteWorkMode;
  immersionActivities?: ImmersionActivities;
  specialConditions?: SpecialConditions;
  createdAt: Date;
  romeCode: RomeCode;
  romeLabel: string;
};
