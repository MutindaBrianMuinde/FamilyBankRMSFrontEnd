import { RouteInfo } from "./sidebar.metadata";
import { admin } from "./admin";
import { reconciliation } from "./reconciliation";
import { roles_users_audits } from "./roles_users_audits";
import { report } from "./reports";

export const ROUTES: RouteInfo[] = [
  ...admin,
  ...reconciliation,
  ...roles_users_audits,
  ...report,
  // {
  //   path: "/logout",
  //   title: "Log Out",
  //   moduleName: "LogoutModule",
  //   iconType: "feather",
  //   icon: "log-out",
  //   class: "",
  //   groupTitle: false,
  //   badge: "",            // Added placeholder
  //   badgeClass: "",       // Added placeholder
  //   role: ["All"],
  //   privileges: [],
  //   subsidiary: ["AdminModule"],
  //   submenu: []
  // }
];