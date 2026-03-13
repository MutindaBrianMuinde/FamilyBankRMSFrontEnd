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
        path: "/admin/configurations/subsidiary",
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
    moduleName: "src-location-management",
    iconType: "feather",
    icon: "folder",
    class: "",
    groupTitle: false,
    badge: "",
    badgeClass: "",
    role: ["ROLE_SUPERUSER", "All"],
    permissions: [
      permissions.CREATE_FILE_SOURCE,
      permissions.EDIT_FILE_SOURCE,
      permissions.VIEW_FILE_SOURCE,
      permissions.DELETE_FILE_SOURCE,
    ],

    submenu: [],
  },
  ];
  
  export { settlements };
  