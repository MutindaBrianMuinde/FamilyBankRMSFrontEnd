import { RouteInfo } from "./sidebar.metadata";
import { admin } from "./admin";
import { roles_users_audits } from "./roles_users_audits";
import { httum_and_archives } from "./httum_and_archives";
import { report } from "./reports";

// import { cards } from "./cards_n_merchant";
export const ROUTES: RouteInfo[] = [
  ...admin,
  // ...httum_and_archives,
  ...roles_users_audits,
  ...report,
];
