import { PermissionsReference } from "src/app/data/types/permissions-reference";
const permissions = PermissionsReference
const settlements = [

  {
    path: "",
    title: "settlements",
    moduleName: "",
    iconType: "",
    icon: "",
    class: "",
    groupTitle: true,
    badge: "",
    badgeClass: "",
    role: ["ROLE_SUPERUSER"],
    permissions: [permissions.INITIALIZE_SETTLEMENT],
    subsidiary: [
      "AdminModule",
    ],
    submenu: [],
  },
  {
    path: "",
    title: "Configurations",
    moduleName: "ConfigurationsModule",
    iconType: "feather",
    icon: "settings",
    class: "menu-toggle",
    groupTitle: false,
    badge: "",
    badgeClass: "",
    role: ["ROLE_SUPERUSER"],
    permissions: [],
    submenu: [
      {
        path: "/settlements/settlement-dashboard",
        title: "GL Configurations",
        moduleName: "subsidiary",
        iconType: "",
        icon: "",
        class: "ml-menu",
        groupTitle: false,
        badge: "",
        badgeClass: "",
        role: [""],
        permissions: [
          permissions.CREATE_SUBSIDIARY,
          permissions.EDIT_SUBSIDIARY,
          permissions.VIEW_SUBSIDIARY,
          permissions.DELETE_SUBSIDIARY,
        ],
        submenu: [],
      },
    ],
  },

  {
    path: "/settlements/settlement-dashboard",
    title: "Settlement",
    moduleName: "Settlements",
    iconType: "feather",
    icon: "folder",
    class: "",
    groupTitle: false,
    badge: "",
    badgeClass: "",
    role: ["ROLE_SUPERUSER"],
    permissions: [permissions.INITIALIZE_SETTLEMENT
    ],
    submenu: [],
  },
];

export { settlements };
