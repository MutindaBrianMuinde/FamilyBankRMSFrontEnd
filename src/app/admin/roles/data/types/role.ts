import {Privilege} from "./privilege";

export interface Role {
  // role: Role;
  id?: number,
  name?: string,
  policyIds?: string[],
  policies?: string[],   //policies from the api 
  description?: string,

  privileges?: String[];
  accessRights?: Privilege[];
}
