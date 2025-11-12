import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ConfigshandlerService {
  downloadGLAccountTemplate() {
    throw new Error("Method not implemented.");
  }
  uploadGLAccountsBulk(formData: FormData) {
    throw new Error("Method not implemented.");
  }
  createGLAccount(glAccountData: { glName: any; glNumber: any; statementAccountNumber: any; subsidiaryId: any; currencyId: any; currencyCode: any; moduleTypeId: any; processType: any; varianceCheck: any; autoPosting: any; postingFile: any; tolerance: any; accessFee: any; }) {
    throw new Error("Method not implemented.");
  }


  subsidiary_url = environment.apiUrl + "/api/v1/subsidiary-config/";
  currency_url = environment.apiUrl + "/api/v1/currencies";
  moduleType_url = environment.apiUrl + "/api/v1/module-type";

  constructor(private http: HttpClient) { }

  getAllSubsidiaries(page: number, size: number, sortField: string, sortDirection: string): Observable<any> {
    const params = {
      page: page.toString(),
      size: size.toString(),
      sortField: sortField,
      sortDirection: sortDirection
    };

    return this.http.get<any>(`${this.subsidiary_url}getAll`, { params });
  }

  getanyDetails(anyId: string): Observable<any> {
    const getanyDetailsUrl = `${this.subsidiary_url}${anyId}`;
    return this.http.get<any>(getanyDetailsUrl).pipe(
      catchError(error => {
        console.error('Error fetching any details', error);
        return of(null); // or handle error accordingly
      })
    );
  }

  fetchAllAccessRights(): Observable<any> {
    const fetchAllAccessRightsUrl = `${this.subsidiary_url}access-rights`;

    return this.http.get<any>(fetchAllAccessRightsUrl)
  }

  activateany(anyId): Observable<any> {
    const activateSubsidiaryUrl = `${this.subsidiary_url}activate-any/${anyId}`;

    return this.http.put<any>(activateSubsidiaryUrl, {})
  }

  getAllActiveanys(): Observable<any> {
    const getAllActiveanysUrl = `${this.subsidiary_url}active-anys`;

    return this.http.get<any>(getAllActiveanysUrl, {})
  }

  getAllanys(): Observable<any> {
    const getAllanysUrl = `${this.subsidiary_url}all-anys`;

    return this.http.get<any>(getAllanysUrl)
  }

  createSubsidiary(subsidiaryData: any): Observable<any> {
    const createSubsidiaryUrl = `${this.subsidiary_url}create`;
    return this.http.post<any>(createSubsidiaryUrl, subsidiaryData);
  }


  deleteSub(anyId): Observable<any> {
    const deactivateSubsidiaryUrl = `${this.subsidiary_url}deactivate-any`;

    return this.http.put<any>(deactivateSubsidiaryUrl, { id: anyId })
  }

  getAllinactiveanys(anyId): Observable<any> {
    const getAllinactiveanysUrl = `${this.subsidiary_url}inactive-anys`;

    return this.http.put<any>(getAllinactiveanysUrl, {})
  }

  updateSubsidiary(id, payload): Observable<any> {
    const getAllinactiveanysUrl = `${this.subsidiary_url}update-any`;

    return this.http.put<any>(getAllinactiveanysUrl, id)
  }



  /********************************************=========CONFIGURE CURRENCY SERVICE =============********************* */
  createCurrency(currencyData: { currencyName: string; status: boolean }): Observable<any> {
    return this.http.post<any>(`${this.currency_url}`, currencyData);
  }

  getAllCurrencies(page: number, size: number, sortBy: string, sortDir: string) {
    // const params = { page: page.toString(), size: size.toString(), sort: `${sortBy},${sortDir}` };
    const params = { page: page.toString(), size: size.toString(), sortBy: sortBy, sortDir: sortDir };
    return this.http.get<any>(`${this.currency_url}`, { params });
  }

  /********************************************=========CONFIGURE MODULE TYPES SERVICE =============********************* */

  createModule(moduleData: { moduleName: string; status: boolean }): Observable<any> {
    return this.http.post<any>(`${this.moduleType_url}/create`, moduleData);
  }

  getAllModuleTypes(page: number, size: number, sortField: string, sortDirection: string) {
    const params = { page: page.toString(), size: size.toString(), sortField: sortField, sortDirection: sortDirection };
    return this.http.get<any>(`${this.moduleType_url}/getAll`, { params });
  }
}


