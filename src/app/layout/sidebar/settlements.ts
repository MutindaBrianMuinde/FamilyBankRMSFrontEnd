import { PermissionsReference } from "src/app/data/types/permissions-reference";
const  permissions = PermissionsReference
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
      permissions: [permissions.GENERATE_REPORT],
      subsidiary: [
        "AdminModule",
      ],
      submenu: [],
    },
 {
    path: "/admin/configurations", // ADDED PATH like Audit has
    title: "Configurations",
    moduleName: "ConfigurationsModule",
    iconType: "feather",
    icon: "settings",
    class: "menu-toggle", // CHANGED: Same as Audit
    groupTitle: false,
    badge: "",
    badgeClass: "",
    role: ["ROLE_SUPERUSER"],
    permissions: [],

    submenu: [
          {
        path: "/admin/configurations/settlement/gl-configs",
        title: "GL Configurations",
        moduleName: "glconfigs",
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
          permissions.CREATE_MODULE_TYPE
        ],
        submenu: [],
      },
          {
        path: "/admin/configurations/settlement/branches",
        title: "Branch Configurations",
        moduleName: "branches",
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
          permissions.CREATE_MODULE_TYPE,
        ],
        submenu: [],
      },
          {
        path: "/admin/configurations/settlement/rate-configs",
        title: "Rates Configurations",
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
          permissions.CREATE_MODULE_TYPE,
        ],
        submenu: [],
      },
          {
        path: "/admin/configurations/settlement/rate-maintenance",
        title: "Rate Maintenance",
        moduleName: "rate-maintenance",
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
          permissions.CREATE_MODULE_TYPE,
        ],
        submenu: [],
      },
          {
        path: "/admin/configurations/settlement/tariff-configs",
        title: "Tariff Configurations",
        moduleName: "tarriffs",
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
          permissions.CREATE_MODULE_TYPE,
        ],
        submenu: [],
      },
     ],
  },
  
{
    path: "/admin/configurations/settlement/settlement-dashboard",
    title: "Settlement",
    moduleName: "Settlements",
    iconType: "feather",
    icon: "dollar-sign",
    class: "",
    groupTitle: false,
    badge: "",
    badgeClass: "",
    role: ["ROLE_SUPERUSER", "All"],
    permissions: [
      permissions.INITIALIZE_SETTLEMENT
    ],

    submenu: [],
  },
  ];
  
  export { settlements };
  
