import { HttpClient, HttpHeaders } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable, of } from "rxjs";
import { catchError } from "rxjs/operators";
import { environment } from "src/environments/environment";
import { HttpParams } from "@angular/common/http";

@Injectable({
  providedIn: "root",
})
export class ConfigshandlerService {
  subsidiary_url = environment.apiUrl + "/api/v1/subsidiary-config/";
  currency_url = environment.apiUrl + "/api/v1/currencies";
  moduleType_url = environment.apiUrl + "/api/v1/module-type";
  glmaintenance_url = environment.apiUrl + "/api/v1/gl-maintenance";
  filesconfigs_url = environment.apiUrl + "/api/v1/file-configs";
  srclocation_url = environment.apiUrl + "/api/v1/source-locations";

  constructor(private http: HttpClient) {}

  getAllSubsidiaries(
    page: number,
    size: number,
    sortBy: string,
    direction: string,
  ): Observable<any> {
    const params = {
      page: page.toString(),
      size: size.toString(),
      sortBy: sortBy,
      direction: direction,
    };

    return this.http.get<any>(`${this.subsidiary_url}getAll`, { params });
  }

  getanyDetails(anyId: string): Observable<any> {
    const getanyDetailsUrl = `${this.subsidiary_url}${anyId}`;
    return this.http.get<any>(getanyDetailsUrl).pipe(
      catchError((error) => {
        console.error("Error fetching any details", error);
        return of(null); // or handle error accordingly
      }),
    );
  }

  fetchAllAccessRights(): Observable<any> {
    const fetchAllAccessRightsUrl = `${this.subsidiary_url}access-rights`;

    return this.http.get<any>(fetchAllAccessRightsUrl);
  }

  activateany(anyId): Observable<any> {
    const activateSubsidiaryUrl = `${this.subsidiary_url}activate-any/${anyId}`;

    return this.http.put<any>(activateSubsidiaryUrl, {});
  }

  getAllActiveanys(): Observable<any> {
    const getAllActiveanysUrl = `${this.subsidiary_url}active-anys`;

    return this.http.get<any>(getAllActiveanysUrl, {});
  }

  getAllanys(): Observable<any> {
    const getAllanysUrl = `${this.subsidiary_url}all-anys`;

    return this.http.get<any>(getAllanysUrl);
  }

  createSubsidiary(subsidiaryData: any): Observable<any> {
    const createSubsidiaryUrl = `${this.subsidiary_url}create`;
    return this.http.post<any>(createSubsidiaryUrl, subsidiaryData);
  }

  deleteSub(id: number): Observable<any> {
    const url = `${this.subsidiary_url}soft-delete/${id}`;
    return this.http.delete<any>(url);
  }

  getAllinactiveanys(anyId): Observable<any> {
    const getAllinactiveanysUrl = `${this.subsidiary_url}inactive-anys`;

    return this.http.put<any>(getAllinactiveanysUrl, {});
  }

  updateSubsidiary(id: number, payload: any): Observable<any> {
    const url = `${this.subsidiary_url}update/${id}`;
    return this.http.put<any>(url, payload); // send the correct payload
  }

  /********************************************=========CONFIGURE CURRENCY SERVICE =============********************* */
  createCurrency(currencyData: {
    currencyName: string;
    status: boolean;
  }): Observable<any> {
    return this.http.post<any>(`${this.currency_url}`, currencyData);
  }

  getAllCurrencies(
    page: number,
    size: number,
    sortBy: string,
    sortDir: string,
  ) {
    // const params = { page: page.toString(), size: size.toString(), sort: `${sortBy},${sortDir}` };
    const params = {
      page: page.toString(),
      size: size.toString(),
      sortBy: sortBy,
      sortDir: sortDir,
    };
    return this.http.get<any>(`${this.currency_url}`, { params });
  }

  deleteCurrency(id: number): Observable<any> {
    return this.http.delete<any>(`${this.currency_url}/${id}`);
  }

  getCurrencyById(id: number): Observable<any> {
    return this.http.get<any>(`${this.currency_url}/${id}`);
  }

  updateCurrency(
    id: number,
    currencyData: { currencyName: string; status: boolean },
  ): Observable<any> {
    return this.http.put<any>(`${this.currency_url}/${id}`, currencyData);
  }

  /********************************************=========CONFIGURE MODULE TYPES SERVICE =============********************* */

  createModule(moduleData: {
    moduleName: string;
    status: boolean;
  }): Observable<any> {
    return this.http.post<any>(`${this.moduleType_url}/create`, moduleData);
  }

  getAllModuleTypes(
    page: number,
    size: number,
    sortBy: string,
    direction: string,
  ) {
    const params = {
      page: page.toString(),
      size: size.toString(),
      sortBy: sortBy,
      direction: direction,
    };
    return this.http.get<any>(`${this.moduleType_url}/getAll`, { params });
  }

  updateModuleType(id: number, data: any): Observable<any> {
    return this.http.put(`${this.moduleType_url}/update/${id}`, data);
  }

  deleteModuleType(id: number): Observable<any> {
    return this.http.put(`${this.moduleType_url}/soft-delete/${id}`, {});
  }

  getModuleTypeById(id: number): Observable<any> {
    return this.http.get(`${this.moduleType_url}/${id}`);
  }

  // /api/v1/module-type/update/{id}
  /********************************************=========CONFIGURE GL MAINTENANCE SERVICE =============********************* */

  downloadGLAccountTemplate(): Observable<Blob> {
    // Replace with your actual endpoint URL
    const url = `${this.glmaintenance_url}/download-template`;

    return this.http.get(url, {
      responseType: "blob",
      headers: new HttpHeaders({
        Accept:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    });
  }

  // uploadGLAccountsBulk(formData: FormData) {
  //   throw new Error("Method not implemented.");
  // }

  /**
   * Upload GL Accounts in bulk via Excel file
   * @param formData - FormData containing the Excel file
   */
  uploadGLAccountsBulk(formData: FormData): Observable<any> {
    return this.http.post(`${this.glmaintenance_url}/bulk-import`, formData, {
      headers: new HttpHeaders({
        // Don't set Content-Type - browser will set it automatically with boundary
      }),
    });
  }

  /**
   * Create a new GL Account
   */
  createGLAccount(data: any): Observable<any> {
    return this.http.post(`${this.glmaintenance_url}`, data);
  }

  /**
   * Get all GL Accounts////TO-DO I CAN"T SEE PARAMS
   */
  getAllGLAccounts(): Observable<any> {
    return this.http.get(`${this.glmaintenance_url}`);
  }

  /**
   * Get GL Account by ID
   */
  getGLAccountById(id: number): Observable<any> {
    return this.http.get(`${this.glmaintenance_url}/${id}`);
  }

  /**
   * Update GL Account
   */
  updateGLAccount(id: number, data: any): Observable<any> {
    return this.http.put(`${this.glmaintenance_url}/${id}`, data);
  }

  /**
   * Delete GL Account
   */
  deleteGLAccount(id: number): Observable<any> {
    return this.http.delete(`${this.glmaintenance_url}/${id}`);
  }
  /**
   * Get GL Accounts filtered by approval status (used for tabs: APPROVED, PENDING, REJECTED)
   */
  getGLAccountsByApprovalStatus(
    approvalStatus: "APPROVED" | "PENDING" | "REJECTED",
    page: number = 0,
    size: number = 10,
    sortBy: string = "id",
    direction: string = "asc",
  ): Observable<any> {
    const params = {
      page: page.toString(),
      size: size.toString(),
      sortBy: sortBy,
      direction: direction,
    };

    return this.http.get<any>(
      `${this.glmaintenance_url}/approval-status/${approvalStatus}`,
      { params },
    );
  }

  /**
   * Approve a pending GL account (changes status to active & approvalStatus to APPROVED)
   */
  approveGLAccount(id: number): Observable<any> {
    return this.http.post<any>(`${this.glmaintenance_url}/approve/${id}`, {});
  }

  /**
   * Reject a pending GL account (sets approvalStatus to REJECTED with reason)
   */
  rejectGLAccount(id: number, reason: string): Observable<any> {
    const params = new HttpParams().set("reason", reason);
    return this.http.post<any>(
      `${this.glmaintenance_url}/reject/${id}`,
      {},
      { params },
    );
  }
  // /********************************************=========END OF GL MAINTENANCE SERVICE =============********************* */

  /*******************************************============FILE CONFIGURATIONS SERVICE=======================**************************** */
  // File Configuration Methods
  getAllFileConfigurations(): Observable<any> {
    return this.http.get(`${this.filesconfigs_url}`);
  }

  getFileConfigurationById(id: number): Observable<any> {
    return this.http.get(`${this.filesconfigs_url}/${id}`);
  }

  createFileConfiguration(data: any): Observable<any> {
    return this.http.post(`${this.filesconfigs_url}`, data);
  }

  updateFileConfiguration(id: number, data: any): Observable<any> {
    return this.http.put(`${this.filesconfigs_url}/${id}`, data);
  }

  deleteFileConfiguration(id: number): Observable<any> {
    return this.http.delete(`${this.filesconfigs_url}/${id}`);
  }

  // File Configuration Bulk Upload Methods
  downloadFileConfigurationTemplate(): Observable<any> {
    return this.http.get(`${this.filesconfigs_url}/template`, {
      responseType: "blob",
    });
  }

  uploadFileConfigurationsBulk(formData: FormData): Observable<any> {
    return this.http.post(`${this.filesconfigs_url}/bulk-upload`, formData);
  }
  /*******************************************============END OF FILE CONFIGURATIONS SERVICE=======================**************************** */

  getAllFileSources(): Observable<any> {
    return this.http.get(`${this.srclocation_url}`);
  }

  createFileSource(data: any): Observable<any> {
    return this.http.post(`${this.srclocation_url}`, data);
  }

  updateFileSource(id: number, data: any): Observable<any> {
    return this.http.put(`${this.srclocation_url}/${id}`, data);
  }

  deleteFileSource(id: number): Observable<any> {
    return this.http.delete(`${this.srclocation_url}/${id}`);
  }

  activateFileSource(id: number): Observable<any> {
    return this.http.patch(
      `${this.srclocation_url}/file-sources/${id}/activate`,
      {},
    );
  }
}
