import { RouteInfo } from "./sidebar.metadata";
import { admin } from "./admin";
import { reconciliation } from "./reconciliation";
import { roles_users_audits } from "./roles_users_audits";
import { report } from "./reports";
import { settlements } from "./settlements";

export const ROUTES: RouteInfo[] = [
  ...admin,
  ...reconciliation,
  ...settlements,
  ...roles_users_audits,
  ...settlements,
  ...report,
];