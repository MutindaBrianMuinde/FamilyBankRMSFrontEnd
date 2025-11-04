const report = [
   
    {
      path: "",
      title: "REPORTS MANAGEMENT",
      moduleName: "",
      iconType: "",
      icon: "",
      class: "",
      groupTitle: true,
      badge: "",
      badgeClass: "",
      role: ["ROLE_SUPERUSER"],
      privileges: ["GENERATE_DAILY_RECON_REPORTS"],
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
      privileges: ["GENERATE_DAILY_RECON_REPORTS"],
      subsidiary: [
        "AdminModule",
      ],
      submenu: [],
    },
    {
      path: "/admin/recon-reports/assign-gls",
      title: "Assign GLs",
      moduleName: "reports",
      iconType: "feather",
      icon: "file-text",
      class: "",
      groupTitle: false,
      badge: "",
      badgeClass: "",
      role: ["ROLE_SUPERUSER"],
      privileges: ["GENERATE_DAILY_RECON_REPORTS"],
      subsidiary: [
        "AdminModule",
      ],
      submenu: [],
    },
  
  ];
  
  export { report };
  