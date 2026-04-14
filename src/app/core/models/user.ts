import {Role} from "../../admin/roles/data/types/role";

export interface User{
  username?: string;
  creationDate?: Date;
  firstLogin?: Boolean;
  hasAcceptedTerms?: Boolean;
  deletedDate?: Date;
  email?: string;
  firstName?: string;
  id?: number;
  isLoggedIn?: number;
  lastName?: string;
  password?: string;
  resetPasswordToken?: string;
  resetPasswordTokenExpire?: Date;
  roles?: any;
  token?:string;
  img?: string;
  phoneNumber?:string;
  status?: string;
  approvalStatus?: string;
}