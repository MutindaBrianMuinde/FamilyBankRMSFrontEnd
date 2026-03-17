// Sidebar route metadata
export interface RouteInfo {
  path?: string;
  title?: string;
  moduleName?: string;
  iconType?: string;
  icon?: string;
  class?: string;
  groupTitle?: boolean;
  badge?: string;
  badgeClass?: string;
  // role: string[];
  permissions?: string[];
  // subsidiary: string[];
  submenu: RouteInfo[];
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