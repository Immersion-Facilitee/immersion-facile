import type { ftAdvisorKinds } from "shared";

export type FtConnectAdvisorsKind = (typeof ftAdvisorKinds)[number];

export type FtConnectAdvisorDto = {
  email: string;
  firstName: string;
  lastName: string;
  type: FtConnectAdvisorsKind;
};
