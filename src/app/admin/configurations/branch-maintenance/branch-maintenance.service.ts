import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from 'src/environments/environment';

export interface BranchExtEntry {
    extCode: string;
    extMpesaName: string;
}

export interface BranchMaintenanceConfig {
    id?: number;
    branchCode: number;
    branchName: string;
    floatCode: string;
    floatMpesaName: string;
    superAgencyCode: string;
    superAgencyMpesaName: string;
    floatExtEntries: BranchExtEntry[];
    superAgencyExtEntries: BranchExtEntry[];
    moduleTypeId: number;
    moduleTypeName?: string;
    status: boolean;
    createdBy?: string;
    createdAt?: string;
    updatedAt?: string;
    updatedBy?: string;
}

export interface FloatModuleResponse {
    id: number;
    moduleName: string;
    reconType: string;
    status: boolean;
}

@Injectable({
    providedIn: 'root'
})
export class BranchMaintenanceService {
    private readonly apiUrl = `${environment.apiUrl}/api/v1/float-recon`;

    constructor(private http: HttpClient) { }

    /**
     * Get the Float module by ReconType (not by name).
     * This is the reliable way to get the Float module regardless of name changes.
     */
    getFloatModule(): Observable<FloatModuleResponse> {
        return this.http.get<any>(`${this.apiUrl}/module`).pipe(
            map(res => res.entity as FloatModuleResponse)
        );
    }

    getAll(moduleTypeId: number, search: string = '', page: number = 0, size: number = 20): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/branch-config`, {
            params: {
                moduleTypeId: moduleTypeId.toString(),
                search,
                page: page.toString(),
                size: size.toString()
            }
        });
    }

    getById(id: number): Observable<BranchMaintenanceConfig> {
        return this.http.get<any>(`${this.apiUrl}/branch-config/${id}`).pipe(
            map(res => res.entity || res)
        );
    }

    create(data: Partial<BranchMaintenanceConfig>): Observable<any> {
        return this.http.post<any>(`${this.apiUrl}/branch-config`, data);
    }

    update(id: number, data: Partial<BranchMaintenanceConfig>): Observable<any> {
        return this.http.put<any>(`${this.apiUrl}/branch-config/${id}`, data);
    }

    delete(id: number): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/branch-config/${id}`);
    }

    getReconRecords(moduleTypeId: number, page: number = 0, size: number = 20): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/records`, {
            params: {
                moduleTypeId: moduleTypeId.toString(),
                page: page.toString(),
                size: size.toString()
            }
        });
    }
}