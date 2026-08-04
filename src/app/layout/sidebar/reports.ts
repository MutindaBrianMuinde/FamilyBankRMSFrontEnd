import { PermissionsReference } from "src/app/data/types/permissions-reference";
const  permissionsReference = PermissionsReference
const report = [
   
    {
      path: "",
      title: "reports management",
      moduleName: "",
      iconType: "",
      icon: "",
      class: "",
      groupTitle: true,
      badge: "",
      badgeClass: "",
      role: ["ROLE_SUPERUSER"],
      permissions: [permissionsReference.GENERATE_REPORT],
      subsidiary: [
        "AdminModule",
      ],
      submenu: [],
    },
    {
      path: "/admin/recon-reports/recon-mgmt-reports",
      title: "Reports",
      moduleName: "reports",
      iconType: "feather",
      icon: "file-text",
      class: "",
      groupTitle: false,
      badge: "",
      badgeClass: "",
      role: ["ROLE_SUPERUSER"],
      permissions: [permissionsReference.GENERATE_REPORT],
      subsidiary: [
        "AdminModule",
      ],
      submenu: [],
    },
  ];
  
  export { report };
  