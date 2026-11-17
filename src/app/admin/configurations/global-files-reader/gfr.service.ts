import { HttpClient, HttpParams } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "src/environments/environment";

const baseUrl = `${environment.apiUrl}/api/v1/gfr`;

@Injectable({
  providedIn: "root",
})
export class GfrService {
  constructor(private http: HttpClient) {}

  public createConfiguration(request: any): Observable<any> {
    const addGLUrl = `${environment.apiUrl}/api/v1/gfr/add`;
    return this.http.post<any>(addGLUrl, request);
  }

  public getFileTypes(): Observable<any> {
    const fileTypesUrl = `${environment.apiUrl}/api/v1/gfr/fileTypes`;
    return this.http.get<any>(fileTypesUrl);
  }

  public getReconTypes(): Observable<any> {
    const reconTypesUrl = `${environment.apiUrl}/api/v1/gfr/reconTypes`;
    return this.http.get<any>(reconTypesUrl);
  }

  public fetchAllFileConfigurations(
    page: number,
    size: number,
    searchTerm?: string | null,
    sort?: string,
  ): Observable<any> {
    let params: any = { page, size };
    if (searchTerm) {
      params.searchTerm = searchTerm;
    }
    if (sort) {
      params.sort = sort;
    }
    const reconTypesUrl = `${environment.apiUrl}/api/v1/gfr`;
    return this.http.get<any>(reconTypesUrl, { params: params });
  }

  public getConfigurationByProductConfig(id: number): Observable<any> {
    const reconTypesUrl = `${environment.apiUrl}/api/v1/gfr/${id}`;
    return this.http.get<any>(reconTypesUrl);
  }

  public getBridgeColumns(glMaintenanceId: number): Observable<string[]> {
    const bridgeColumnsUrl = `${environment.apiUrl}/api/v1/gfr/bridge-columns`;
    return this.http.get<string[]>(bridgeColumnsUrl, {
      params: { glMaintenanceId },
    });
  }

  public updateConfiguration(request: any): Observable<any> {
    const addGLUrl = `${environment.apiUrl}/api/v1/gfr/update`;
    return this.http.put<any>(addGLUrl, request);
  }

  public deleteConfiguration(id: number): Observable<any> {
    const deleteUrl = `${environment.apiUrl}/api/v1/gfr/${id}`;
    return this.http.delete<any>(deleteUrl);
  }

  previewConfig(previewRequest: any, params: HttpParams) {
    const reconTypesUrl = `${environment.apiUrl}/api/v1/gfr/preview`;
    return this.http.post<any>(reconTypesUrl, previewRequest, { params });
  }

  previewRRNPipeline(pipelineRequest: any, params: HttpParams) {
    const rrnPreviewUrl = `${environment.apiUrl}/api/v1/gfr/preview/rrn`;
    return this.http.post<any>(rrnPreviewUrl, pipelineRequest, { params });
  }

  previewBalance(balanceRequest: any, params: HttpParams) {
    const balancePreviewUrl = `${environment.apiUrl}/api/v1/gfr/preview/balance`;
    return this.http.post<any>(balancePreviewUrl, balanceRequest, { params });
  }

  aiMap(request: any): Observable<any> {
    const url = `${environment.apiUrl}/api/v1/gfr/ai/map`;
    return this.http.post<any>(url, request);
  }

  aiMapFile(file: File, fields: any[]): Observable<any> {
    const url = `${environment.apiUrl}/api/v1/gfr/ai/map/upload`;
    const formData = new FormData();
    formData.append("file", file);
    formData.append("fields", JSON.stringify(fields));
    return this.http.post<any>(url, formData);
  }

  aiMapJob(jobId: string): Observable<any> {
    const url = `${environment.apiUrl}/api/v1/gfr/ai/map/jobs/${jobId}`;
    return this.http.get<any>(url);
  }

  generateRrnRegex(request: any): Observable<any> {
    const url = `${environment.apiUrl}/api/v1/gfr/ai/rrn-regex`;
    return this.http.post<any>(url, request);
  }

  generateRrnRegexLocal(request: any): Observable<any> {
    const url = `${environment.apiUrl}/api/v1/gfr/ai/rrn-regex/local`;
    return this.http.post<any>(url, request);
  }
}
