import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from 'src/environments/environment';

export interface SummaryConfig {
    id: number;
    moduleTypeId: number;
    moduleTypeName?: string;
    summaryComputationTree?: any;
    balances?: any[];
    statuses?: any[];
    movementSection?: { enabled: boolean; outputName?: string; displayColumns?: any[] };
    summaryScope?: string;
    branchMode?: string;
    glMaintenanceId?: number | null;
    glMaintenanceIds?: number[];
    headerConfig?: any[];
    headerOrientation?: string;
    summaryScopeLabel?: string;
    isActive?: boolean;
    createdBy?: string;
    createdAt?: string;
    updatedAt?: string;
    updatedBy?: string;
}

@Injectable({
    providedIn: 'root'
})
export class SummaryService {
    private readonly apiUrl = `${environment.apiUrl}/api/v1/summary`;

    constructor(private http: HttpClient) { }

    getAll(page: number = 0, size: number = 200, sort: string = 'id', order: string = 'desc'): Observable<any> {
        // Backend doesn't support pagination yet, but keeping params for future compatibility
        return this.http.get<any>(`${this.apiUrl}/config`);
    }

    getById(id: number): Observable<SummaryConfig> {
        return this.http.get<any>(`${this.apiUrl}/config/${id}`).pipe(
            map(res => res.entity || res)
        );
    }

    create(data: any): Observable<any> {
        return this.http.post<any>(`${this.apiUrl}/config`, data);
    }

    update(data: any): Observable<any> {
        return this.http.put<any>(`${this.apiUrl}/config/${data.id}`, data);
    }

    delete(id: number): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/config/${id}`);
    }

    generateSummaryExcel(reconDate: string, moduleTypeId: number): Observable<Blob> {
        const params = new HttpParams()
            .set('reconDate', reconDate)
            .set('moduleTypeId', moduleTypeId.toString());

        return this.http.get(`${this.apiUrl}/get-summary-file`, {
            params,
            responseType: 'blob'
        });
    }

    getTransactionAvailableColumns(): Observable<any> {
        return this.http.get<any>(`${environment.baseUrl}/api/httum-config/available-columns`);
    }

    getFileConfigsByGlMaintenanceId(glMaintenanceId: number): Observable<any[]> {
        return this.http.get<any[]>(`${environment.apiUrl}/api/v1/file-configs/gl-maintenance/${glMaintenanceId}`);
    }

    getFileConfigsByModuleTypeId(moduleTypeId: number): Observable<any[]> {
        return this.http.get<any[]>(`${environment.apiUrl}/api/v1/file-configs/module-type/${moduleTypeId}`);
    }

    getAllReconBranches(): Observable<any[]> {
        const params = new HttpParams()
            .set('page', '0')
            .set('size', '200')
            .set('sort', 'name,asc');

        return this.http.get<any>(`${environment.apiUrl}/api/v1/recon-branches/all`, { params }).pipe(
            map((response) => {
                const result = response?.result ?? response?.entity ?? response ?? {};
                const data = result?.data ?? result?.content ?? response?.data ?? response?.content ?? [];
                return Array.isArray(data) ? data : [];
            })
        );
    }

}
