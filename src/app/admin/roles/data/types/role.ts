import {Privilege} from "./privilege";

export interface Role {
  // role: Role;
  id?: number,
  name?: string,
  privileges?: String[];
  accessRights?: Privilege[];
}
