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

interface Module {
  id: number;
  moduleName: string;
  processType: string;
  glMaintenances: GLMaintenance[];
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

  loading = false;
  modules: Module[] = [];
  processType: string = '';
  selectedModule!: Module | null;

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

    this.rollbackForm = this.fb.group({
      id: [''],
      moduleTypeId: [''],
      reconDate: [''],
      reason: [''],
      remarks: ['']
    });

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

    this.loadModules();
  }

  get dialogTitle(): string {
    return `${this.actionType.charAt(0) + this.actionType.slice(1).toLowerCase()} Rollback`;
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
            glMaintenances: m.glMaintenances
          }));

        this.loading = false;
      },
      error: () => this.loading = false
    });
  }

  onModuleChange(moduleId: number): void {
    this.selectedModule = this.modules.find(m => m.id === moduleId) || null;
  }

  onSubmit(): void {
    if (this.rollbackForm.invalid) return;

    const formValue = this.rollbackForm.value;

    const selectedModule = this.modules.find(
      m => m.id === formValue.moduleTypeId
    );

    if (!selectedModule) {
      this.notificationService.alertError('Invalid module selected');
      return;
    }

    const rollbackData = {
      moduleTypeId: formValue.moduleTypeId,
      reconDate: formValue.reconDate,
      reason: formValue.reason
    };

    let request$;
    this.loading = true;    
    this.processType = selectedModule.processType;

    switch (this.actionType) {
      case 'ADD':
        if (this.processType === 'RECONCILIATION') {
          request$ = this.rollbackservice.createReconRollback(rollbackData);
        } else if (this.processType === 'SETTLEMENT') {
          request$ = this.rollbackservice.createSettlementRollback(rollbackData);
        }
      break;

      case 'UPDATE':
        request$ = this.rollbackservice.updateRollback(formValue.id, {reason: formValue.reason});
      break;

      case 'APPROVE':
      case 'REJECT':
        const verifyAction: 'APPROVE' | 'REJECT' = this.actionType;
        const rollbackVerifyData = {
          entityId: formValue.id,
          action: verifyAction,
          remarks: formValue.remarks,
          moduleTypeId: formValue.moduleTypeId
        };

        if (this.processType === 'RECONCILIATION') {
          request$ = this.rollbackservice.verifyReconRollback(rollbackVerifyData);
        } else if (this.processType === 'SETTLEMENT') {
          request$ = this.rollbackservice.verifySettlementRollback(rollbackVerifyData);
        }
      break;
    }

    request$?.subscribe({
      next: (res: any) => {
        this.notificationService.alertSuccess(res.message);
        this.dialogRef.close('success');
      },
      error: (err) => {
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