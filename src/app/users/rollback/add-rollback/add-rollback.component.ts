import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NotificationService } from 'src/app/data/services/notification.service';
import { ServiceService } from '../../services/service.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subject } from 'rxjs';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

interface GLMaintenance {
  id: number;
  glName: string;
  glNumber: string;
  currencyName: string;
  status: boolean;
}

interface Session {
  id: number;
  sessionName: string;
  sessionOrder: number;
}

interface Module {
  id: number;
  moduleName: string;
  processType: string;
  hasSessions: boolean;
  sessions: Session[];
  glMaintenances: GLMaintenance[];
}

interface RollbackRequest {
  moduleTypeId: number[];
  reconDate: string;
  reason: string;
  sessionId?: number;
}

interface VerifyRollbackRequest {
  entityId: number;
  action: 'APPROVE' | 'REJECT';
  remarks: string;
  moduleTypeId: number;
  sessionId?: number;
}

type ActionType = 'ADD' | 'UPDATE' | 'APPROVE' | 'REJECT';

@Component({
  selector: 'app-add-rollback',
  standalone: false,
  templateUrl: './add-rollback.component.html',
  styleUrl: './add-rollback.component.sass'
})
export class AddRollbackComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;

  rollbackForm!: FormGroup;
  actionType!: ActionType;
  selectedRollback: any;

  loading = false;
  modules: Module[] = [];
  selectedModule: Module | null = null;

  private destroy$ = new Subject<void>();
  maxDate = new Date().toISOString().split('T')[0];

  constructor(
    private dialogRef: MatDialogRef<AddRollbackComponent>,
    private notificationService: NotificationService,
    private fb: FormBuilder,
    private rollbackservice: ServiceService,
    @Inject(MAT_DIALOG_DATA) public dialogData: any
  ) {}

  ngOnInit(): void {
    this.actionType = this.dialogData.actionType;
    this.selectedRollback = this.dialogData.rollback; // ✅ FIXED SOURCE OF TRUTH

    this.rollbackForm = this.fb.group({
      id: [this.selectedRollback?.id],
      moduleTypeId: [this.selectedRollback?.moduleTypeId],
      reconDate: [this.selectedRollback?.reconDate],
      reason: [this.selectedRollback?.reason],
      sessionId: [this.selectedRollback?.sessionId],
      remarks: ['']
    });

    // ✅ VALIDATIONS
    if (this.actionType === 'ADD') {
      this.rollbackForm.get('moduleTypeId')?.setValidators([Validators.required]);
      this.rollbackForm.get('reconDate')?.setValidators([Validators.required]);
      this.rollbackForm.get('reason')?.setValidators([Validators.required, Validators.maxLength(500)]);
    }

    if (this.actionType === 'UPDATE') {
      this.rollbackForm.get('reason')?.setValidators([Validators.required, Validators.maxLength(500)]);
    }

    if (this.actionType === 'APPROVE' || this.actionType === 'REJECT') {
      this.rollbackForm.get('remarks')?.setValidators([Validators.required, Validators.maxLength(500)]);
    }

    this.rollbackForm.updateValueAndValidity();

    // ✅ PATCH DATA (IMPORTANT FOR VERIFY)
    if (this.dialogData?.rollback) {
      const data = this.dialogData.rollback;

      this.rollbackForm.patchValue({
        id: data.id,
        moduleTypeId: data.moduleTypeId,
        sessionId: data.sessionId ?? null
      });
    }

    // Always load modules to get processType and other module details
    this.loadModules();
  }

  get dialogTitle(): string {
    const actionTypeFormatted = this.actionType.charAt(0) + this.actionType.slice(1).toLowerCase();
    const processTypeFormatted = this.selectedModule?.processType 
      ? this.selectedModule.processType.charAt(0) + this.selectedModule.processType.slice(1).toLowerCase()
      : '';
    return `${actionTypeFormatted} ${processTypeFormatted} Rollback`;
  }

  get dialogDescription(): string {
    const actionTypeFormatted = this.actionType.toLowerCase();
    const processTypeFormatted = this.selectedModule?.processType 
      ? this.selectedModule.processType.toLowerCase()
      : '';
    return `Fill in the form below to ${actionTypeFormatted} ${processTypeFormatted} rollback`;
  }

  loadModules(): void {
    this.loading = true;

    const params = new HttpParams()
      .set('page', 0)
      .set('size', 1000)
      .set('sortBy', 'id')
      .set('direction', 'asc');

    this.rollbackservice.fetchModules(params, true).subscribe({
      next: (res: any) => {
        this.modules = (res.result?.data || [])
          .filter((m: any) => m.status)
          .map((m: any) => ({
            id: m.id,
            moduleName: m.moduleName,
            processType: m.processType,
            hasSessions: m.hasSessions,
            sessions: m.sessions || [],
            glMaintenances: m.glMaintenances
          }));

        // For UPDATE/VERIFY actions, find and set the selected module
        if (this.selectedRollback?.moduleTypeId && this.actionType !== 'ADD') {
          this.selectedModule = this.modules.find(m => m.id === this.selectedRollback.moduleTypeId) || null;
        }

        this.loading = false;
      },
      error: () => (this.loading = false)
    });
  }

  onModuleChange(moduleId: number): void {
    this.selectedModule = this.modules.find(m => m.id === moduleId) || null;

    if (this.selectedModule?.hasSessions) {
      this.rollbackForm.get('sessionId')?.setValidators([Validators.required]);
    } else {
      this.rollbackForm.get('sessionId')?.clearValidators();
      this.rollbackForm.get('sessionId')?.setValue(null);
    }

    this.rollbackForm.get('sessionId')?.updateValueAndValidity();
  }

  onSubmit(): void {
    if (this.rollbackForm.invalid) return;

    const formValue = this.rollbackForm.value;

    // =========================
    // ADD / UPDATE
    // =========================
    if (this.actionType === 'ADD' || this.actionType === 'UPDATE') {

      const rollbackData: RollbackRequest = {
        moduleTypeId: formValue.moduleTypeId,
        reconDate: formValue.reconDate,
        reason: formValue.reason,
        sessionId: formValue.sessionId
      };

      if (this.actionType === 'ADD') {
        const request$ = this.selectedModule?.processType === 'RECONCILIATION'
          ? this.rollbackservice.createReconRollback(rollbackData)
          : this.rollbackservice.createSettlementRollback(rollbackData);
        this.handleRequest(request$);
      } else {
        const request$ = this.rollbackservice.updateRollback(formValue.id, { reason: formValue.reason });
        this.handleRequest(request$);
      }
      return;
    }

    // =========================
    // VERIFY (APPROVE / REJECT)
    // =========================
    const verifyPayload: VerifyRollbackRequest = {
      entityId: formValue.id,
      action: this.actionType,
      remarks: formValue.remarks,
      moduleTypeId: this.selectedRollback.moduleTypeId
    };

    // Route to appropriate verify endpoint based on processType from loaded module
    const isReconciliation = this.selectedModule?.processType?.toUpperCase() === 'RECONCILIATION';
    console.log('Selected Module for Verify:', this.selectedModule);
    console.log('process type', this.selectedModule?.processType);
    const request$ = isReconciliation
      ? this.rollbackservice.verifyReconRollback(verifyPayload)
      : this.rollbackservice.verifySettlementRollback(verifyPayload);

    this.handleRequest(request$);
  }

  private handleRequest(request$: any): void {
    this.loading = true;

    request$.subscribe({
      next: (res: any) => {
        this.notificationService.alertSuccess(res.message);
        this.dialogRef.close('success');
      },
      error: (err: any) => {
        this.loading = false;
        this.notificationService.alertError(err.error.message);
      }
    });
  }

  onClose(): void {
    this.dialogRef.close();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}