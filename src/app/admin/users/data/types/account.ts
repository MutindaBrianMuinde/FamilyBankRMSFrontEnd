import {User} from "../../../../core/models/user";

export interface Account extends User{
    status?: number;
    acctActive?: boolean;
}
