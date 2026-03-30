import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from 'src/environments/environment';

export interface BranchMaintenanceConfig {
    id?: number;
    branchName: string;
    floatCode: string;
    floatMpesaName: string;
    superAgencyCode: string;
    superAgencyMpesaName: string;
    floatExtEntries: Array<{ extCode: string; extMpesaName: string }>;
    superAgencyExtEntries: Array<{ extCode: string; extMpesaName: string }>;
    moduleTypeId: number;
    moduleTypeName?: string;
    status: boolean;
    createdBy?: string;
    createdAt?: string;
    updatedAt?: string;
    updatedBy?: string;
}

@Injectable({
    providedIn: 'root'
})
export class BranchMaintenanceService {
    private readonly apiUrl = `${environment.apiUrl}/api/v1/float-recon/branch-config`;

    constructor(private http: HttpClient) { }

    getAll(moduleTypeId: number, search: string = '', page: number = 0, size: number = 20): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}`, {
            params: {
                moduleTypeId: moduleTypeId.toString(),
                search,
                page: page.toString(),
                size: size.toString()
            }
        });
    }

    getById(id: number): Observable<BranchMaintenanceConfig> {
        return this.http.get<any>(`${this.apiUrl}/${id}`).pipe(map(res => res.entity || res));
    }

    create(data: any): Observable<any> {
        return this.http.post<any>(`${this.apiUrl}`, data);
    }

    update(id: number, data: any): Observable<any> {
        return this.http.put<any>(`${this.apiUrl}/${id}`, data);
    }

    delete(id: number): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`);
    }

    getReconRecords(moduleTypeId: number, page: number = 0, size: number = 20): Observable<any> {
        return this.http.get<any>(`${environment.apiUrl}/api/v1/float-recon/records`, {
            params: {
                moduleTypeId: moduleTypeId.toString(),
                page: page.toString(),
                size: size.toString()
            }
        });
    }
}