<<<<<<< HEAD
// import { PermissionsReference } from "src/app/data/types/permissions-reference";
// const  permissions = PermissionsReference
=======
import { PermissionsReference } from "src/app/data/types/permissions-reference";
const  permissions = PermissionsReference
>>>>>>> feature/settlement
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
<<<<<<< HEAD
      // permissions: [permissions.GENERATE_REPORT],
=======
      permissions: [permissions.GENERATE_REPORT],
>>>>>>> feature/settlement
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
<<<<<<< HEAD
        // permissions: [
        //   permissions.CREATE_SUBSIDIARY,
        //   permissions.EDIT_SUBSIDIARY,
        //   permissions.VIEW_SUBSIDIARY,
        //   permissions.DELETE_SUBSIDIARY,
        // ],
=======
        permissions: [
          permissions.CREATE_SUBSIDIARY,
          permissions.EDIT_SUBSIDIARY,
          permissions.VIEW_SUBSIDIARY,
          permissions.DELETE_SUBSIDIARY,
          permissions.CREATE_MODULE_TYPE
        ],
>>>>>>> feature/settlement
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
<<<<<<< HEAD
        // permissions: [
        //   permissions.CREATE_SUBSIDIARY,
        //   permissions.EDIT_SUBSIDIARY,
        //   permissions.VIEW_SUBSIDIARY,
        //   permissions.DELETE_SUBSIDIARY,
        // ],
=======
        permissions: [
          permissions.CREATE_SUBSIDIARY,
          permissions.EDIT_SUBSIDIARY,
          permissions.VIEW_SUBSIDIARY,
          permissions.DELETE_SUBSIDIARY,
          permissions.CREATE_MODULE_TYPE,
        ],
>>>>>>> feature/settlement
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
<<<<<<< HEAD
        // permissions: [
        //   permissions.CREATE_SUBSIDIARY,
        //   permissions.EDIT_SUBSIDIARY,
        //   permissions.VIEW_SUBSIDIARY,
        //   permissions.DELETE_SUBSIDIARY,
        // ],
=======
        permissions: [
          permissions.CREATE_SUBSIDIARY,
          permissions.EDIT_SUBSIDIARY,
          permissions.VIEW_SUBSIDIARY,
          permissions.DELETE_SUBSIDIARY,
          permissions.CREATE_MODULE_TYPE,
        ],
>>>>>>> feature/settlement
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
<<<<<<< HEAD
        // permissions: [
        //   permissions.CREATE_SUBSIDIARY,
        //   permissions.EDIT_SUBSIDIARY,
        //   permissions.VIEW_SUBSIDIARY,
        //   permissions.DELETE_SUBSIDIARY,
        // ],
=======
        permissions: [
          permissions.CREATE_SUBSIDIARY,
          permissions.EDIT_SUBSIDIARY,
          permissions.VIEW_SUBSIDIARY,
          permissions.DELETE_SUBSIDIARY,
          permissions.CREATE_MODULE_TYPE,
        ],
>>>>>>> feature/settlement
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
<<<<<<< HEAD
        // permissions: [
        //   permissions.CREATE_SUBSIDIARY,
        //   permissions.EDIT_SUBSIDIARY,
        //   permissions.VIEW_SUBSIDIARY,
        //   permissions.DELETE_SUBSIDIARY,
        // ],
=======
        permissions: [
          permissions.CREATE_SUBSIDIARY,
          permissions.EDIT_SUBSIDIARY,
          permissions.VIEW_SUBSIDIARY,
          permissions.DELETE_SUBSIDIARY,
          permissions.CREATE_MODULE_TYPE,
        ],
>>>>>>> feature/settlement
        submenu: [],
      },
     ],
  },
  
  {
    path: "/settlements/settlement-dashboard",
    title: "Settlement",
    moduleName: "src-location-management",
    iconType: "feather",
    icon: "folder",
    class: "",
    groupTitle: false,
    badge: "",
    badgeClass: "",
    role: ["ROLE_SUPERUSER", "All"],
<<<<<<< HEAD
    // permissions: [
    //   permissions.CREATE_FILE_SOURCE,
    //   permissions.EDIT_FILE_SOURCE,
    //   permissions.VIEW_FILE_SOURCE,
    //   permissions.DELETE_FILE_SOURCE,
    // ],
=======
    permissions: [
      permissions.CREATE_FILE_SOURCE,
      permissions.EDIT_FILE_SOURCE,
      permissions.VIEW_FILE_SOURCE,
      permissions.DELETE_FILE_SOURCE,
      permissions.CREATE_MODULE_TYPE,
    ],
>>>>>>> feature/settlement

    submenu: [],
  },
  ];
  
  export { settlements };
  