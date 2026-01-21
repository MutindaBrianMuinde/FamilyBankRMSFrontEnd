const reconciliation = [
     {
    path: "",
    title: "reconciliation",
    moduleName: "",
    iconType: "",
    icon: "",
    class: "",
    groupTitle: true,
    badge: "",
    badgeClass: "",
    role: [""],
    privileges: ["VIEW_AUDITTRAIL"],
    subsidiary: ["AdminModule"],
    submenu: [],
  },
   {
    path: "/users/reconciliation-dashboard",
    title: "Reconciliation",
    moduleName: "gfr-management",
    iconType: "feather",
    icon: "repeat",
    class: "",
    groupTitle: false,
    badge: "",
    badgeClass: "",
    role: ["ROLE_SUPERUSER", "All"],
    privileges: ["VIEW_AUDITTRAIL"],
    subsidiary: ["AdminModule"],
    submenu: [],
  },
<<<<<<< HEAD
     {
    path: "/users/manual-triggers",
    title: "Manual Reconciliation",
    moduleName: "gfr-management",
    iconType: "feather",
    icon: "repeat",
=======


      {
    path: "/admin/configurations/view",
    title: "Recon Management",
    moduleName: "reconciliation-management",
    iconType: "feather",
    icon: "layers",
>>>>>>> 2e468fea2352bae07833560f0fe32264a585f945
    class: "",
    groupTitle: false,
    badge: "",
    badgeClass: "",
    role: ["ROLE_SUPERUSER", "All"],
    privileges: ["VIEW_AUDITTRAIL"],
    subsidiary: ["AdminModule"],
    submenu: [],
  },
]
export { reconciliation };