import { PermissionsReference } from "src/app/data/types/permissions-reference";
const permissions = PermissionsReference;
const roles_users_audits = [
  {
    path: "",
    title: "users, audits & health",
    moduleName: "",
    iconType: "",
    icon: "",
    class: "",
    groupTitle: true,
    badge: "",
    badgeClass: "",
    role: ["ROLE_SUPERUSER"],
    permissions: [
      "VIEW_ROLES",
      "VIEW_USERS",
      "VIEW_AUDITTRAIL",
      "CREATE_SUBSIDIARY",
    ],
    subsidiary: ["AdminModule"],
    submenu: [],
  },

    //Policies
  {
    path: "/admin/access-policies/view",
    title: "Policies",
    moduleName: "AccessPolicyModule",
    iconType: "feather",
    icon: "book-open",
    class: "",
    groupTitle: false,
    badge: "",
    badgeClass: "",
    role: ["ROLE_SUPERUSER"],
    permissions: [
      permissions.CREATE_POLICY, 
      permissions.EDIT_POLICY, 
      permissions.VIEW_POLICY, 
      permissions.DELETE_POLICY, 
      permissions.APPROVE_POLICY, 
      permissions.REJECT_POLICY
    ],
    subsidiary: ["AdminModule"],
    submenu: [],
  },

  {
    path: "/admin/roles/view",
    title: "Roles",
    moduleName: "RolesModule",
    iconType: "feather",
    icon: "book",
    class: "",
    groupTitle: false,
    badge: "",
    badgeClass: "",
    role: ["ROLE_SUPERUSER"],
    permissions: [
      permissions.CREATE_ROLE, 
      permissions.EDIT_ROLE, 
      permissions.VIEW_ROLE, 
      permissions.DELETE_ROLE, 
      permissions.APPROVE_ROLE, 
      permissions.REJECT_ROLE
    ],
    subsidiary: ["AdminModule"],
    submenu: [],
  },

  {
    path: "/admin/user-accounts/all",
    title: "User Management",
    moduleName: "user-accounts",
    iconType: "feather",
    icon: "user",
    class: "",
    groupTitle: false,
    badge: "",
    badgeClass: "",
    role: ["ROLE_SUPERUSER"],
    permissions: [
      permissions.CREATE_USER, 
      permissions.EDIT_USER, 
      permissions.VIEW_USER, 
      permissions.DELETE_USER, 
      permissions.LOCK_USER, 
      permissions.KILL_USER_SESSION, 
      permissions.FORCE_RESET_USER_PASSWORD
    ],
    subsidiary: ["AdminModule"],
    submenu: [],
  },

  {
    path: "/admin/dashboard/audit-trail",
    title: "Audit Trail",
    moduleName: "audit-trail",
    iconType: "",
    icon: "bar-chart",
    class: "",
    groupTitle: false,
    badge: "",
    badgeClass: "",
    role: ["ROLE_SUPERUSER"],
    permissions: [permissions.VIEW_AUDIT_TRAIL],
    subsidiary: ["AdminModule"],
    submenu: [],
  },

  {
    path: "/admin/dashboard/monitoring",
    title: "System Health",
    moduleName: "system-health",
    iconType: "",
    icon: "activity",
    class: "",
    groupTitle: false,
    badge: "",
    badgeClass: "",
    role: [""],
    permissions: [permissions.VIEW_SYSTEM_HEALTH],
    subsidiary: ["AdminModule"],
    submenu: [],
  },
];

export { roles_users_audits };
