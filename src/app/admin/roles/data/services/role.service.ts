import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { Role } from "../types/role";
import { AccessPolicy } from 'src/app/admin/access-policy/data/access-policy-service/access-policy';

@Injectable({
  providedIn: 'root'
})
export class RoleService {

  roles_url = environment.apiUrl + "/api/v1/roles/";

  constructor(private http: HttpClient, private accessPolicyService: AccessPolicy) { }

  getRoleById(id: number | string, showSuccess: boolean = true): Observable<any> {
    const getRoleDetailsUrl = `${environment.apiUrl}/api/v1/roles/${id}`;
    return this.http.get<any>(getRoleDetailsUrl).pipe(this.accessPolicyService.handleResponse({ showSuccess: showSuccess = true }));
  }

  fetchAllAccessRights(): Observable<any> {
    const fetchAllAccessRightsUrl = `${this.roles_url}access-rights`;

    return this.http.get<any>(fetchAllAccessRightsUrl)
  }

  approveRole(params: any, showSuccess?: boolean): Observable<any> {
    const approveRoleUrl = `${this.roles_url}approve-role`;

    return this.http.put<any>(approveRoleUrl, params).pipe(this.accessPolicyService.handleResponse({ showSuccess }));
  }

  activateRole(roleId): Observable<any> {
    const activateRoleUrl = `${this.roles_url}activate-role/${roleId}`;

    return this.http.put<any>(activateRoleUrl, {})
  }

  getAllActiveRoles(params?: any): Observable<any> {
    const getAllActiveRolesUrl = `${this.roles_url}active-roles`;

    return this.http.get<any>(getAllActiveRolesUrl, {})
  }

  getAllRoles(params: any, showSuccess?: boolean): Observable<any> {
    const getAllRolesUrl = `${this.roles_url}all-roles`;

    return this.http.get<any>(getAllRolesUrl, { params }).pipe(this.accessPolicyService.handleResponse({ showSuccess: false }));
  }

  createRole(role: Role, showSuccess: boolean = true): Observable<any> {
    const createRoleUrl = `${this.roles_url}create-role`;
    return this.http.post<any>(createRoleUrl, role).pipe(this.accessPolicyService.handleResponse({ showSuccess }));
  }

  deactivateRole(roleId: number, showSuccess: boolean = true): Observable<any> {
    const deactivateRoleUrl = `${this.roles_url}deactivate-role`;

    return this.http.put<any>(deactivateRoleUrl, { id: roleId }).pipe(this.accessPolicyService.handleResponse({ showSuccess }));
  }

  getAllinactiveRoles(roleId): Observable<any> {
    const getAllinactiveRolesUrl = `${this.roles_url}inactive-roles`;

    return this.http.put<any>(getAllinactiveRolesUrl, {})
  }

  updateRole(role: Role, showSuccess: boolean = true): Observable<any> {
    const getAllinactiveRolesUrl = `${this.roles_url}update-role`;

    return this.http.put<any>(getAllinactiveRolesUrl, role).pipe(this.accessPolicyService.handleResponse({ showSuccess }));
  }

  getAnalytics(params: {dateOfCount?: string, countEntityType: string}){
    const analyticsUrl = `${environment.apiUrl}/api/v1/role-count/get-role-count`;
    return this.http.get<any>(analyticsUrl, { params })
  }

}
