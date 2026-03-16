// Sidebar route metadata
export interface RouteInfo {
<<<<<<< HEAD
  path: string;
=======
  path?: string;
>>>>>>> feature/settlement
  title?: string;
  moduleName?: string;
  iconType?: string;
  icon?: string;
  class?: string;
  groupTitle?: boolean;
  badge?: string;
  badgeClass?: string;
<<<<<<< HEAD
  role?: string[];
  // privileges: string[];
  subsidiary?: string[];
  submenu?: RouteInfo[];
=======
  // role: string[];
  permissions?: string[];
  // subsidiary: string[];
  submenu: RouteInfo[];
>>>>>>> feature/settlement
}


//subsidiary naming convention
SubsidiaryNaming: [] = [
  "AdminModule", //Manages the overall administration configurations
  "Grouped Recon", 
  "Kenya", 
  "Uganda",
  "Tanzania", 
  "Rwanda", 
  "South Sudan",
  "DRC", 
]