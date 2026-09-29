import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BranchMaintenanceService } from '../branch-maintenance/branch-maintenance.service';
import { ReconBranch } from '../recon-branch-maintenance/recon-branch-service/recon-branch';
import { ConfigshandlerService } from '../glconfigs/services/configshandler.service';

export enum BranchType {
  FLOAT = 'FLOAT',
  RECON = 'RECON',
}

/** Unified list-row shape used by the table */
export interface ConsolidatedBranchRow {
  id: number;
  branchType: BranchType;
  branchCode: string | number;
  branchName: string;
  /** FLOAT only */
  floatCode?: string;
  floatMpesaName?: string;
  superAgencyCode?: string;
  superAgencyMpesaName?: string;
  moduleTypeId?: number;
  moduleTypeName?: string;
  status?: boolean;
  createdBy?: string;
  createdAt?: string;
  /** RECON only */
  firstName?: string;
  lastName?: string;
  branchEmail?: string;
  glCount?: number;
}

@Injectable({ providedIn: 'root' })
export class ConsolidatedBranchesService {
  constructor(
    private floatService: BranchMaintenanceService,
    private reconService: ReconBranch,
    private configsHandler: ConfigshandlerService,
  ) {}

  // ─── Float Branches ───────────────────────────────────────────────────────

  getFloatModule() {
    return this.floatService.getFloatModule();
  }

  getFloatBranches(
    moduleTypeId: number,
    search: string = '',
    page: number = 0,
    size: number = 10,
  ): Observable<any> {
    return this.floatService.getAll(moduleTypeId, search, page, size);
  }

  getFloatBranchById(id: number): Observable<any> {
    return this.floatService.getById(id);
  }

  createFloatBranch(data: any): Observable<any> {
    return this.floatService.create(data);
  }

  updateFloatBranch(id: number, data: any): Observable<any> {
    return this.floatService.update(id, data);
  }

  deleteFloatBranch(id: number): Observable<any> {
    return this.floatService.delete(id);
  }

  // ─── Recon Branches ───────────────────────────────────────────────────────

  getReconBranches(params: any): Observable<any> {
    return this.reconService.searchReconBranches(params);
  }

  getReconBranchById(id: number): Observable<any> {
    return this.reconService.getReconBranchById(id);
  }

  createReconBranch(data: any): Observable<any> {
    return this.reconService.createReconBranch(data);
  }

  updateReconBranch(data: any): Observable<any> {
    return this.reconService.updateReconBranch(data);
  }

  deleteReconBranch(id: number): Observable<any> {
    return this.reconService.deleteReconBranch(id);
  }

  importReconBranch(formData: FormData): Observable<any> {
    return this.reconService.importReconBranch(formData);
  }

  downloadReconTemplate(): Observable<any> {
    return this.reconService.downloadReconBranchesBulkUploadTemplate();
  }

  // ─── Shared ───────────────────────────────────────────────────────────────

  getGlMaintenances(params: any): Observable<any> {
    return this.configsHandler.searchAllGlmaintenance(params);
  }
}
