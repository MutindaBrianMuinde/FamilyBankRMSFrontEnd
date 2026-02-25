import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NotificationService } from 'src/app/data/services/notification.service';
import { ServiceService } from '../../services/service.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subject } from 'rxjs';
import { MatSnackBar } from '@angular/material/snack-bar';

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
  glMaintenances: GLMaintenance[];
}

type ActionType = 'ADD' | 'UPDATE' | 'APPROVE' | 'REJECT';

interface RollbackDialogData {
  actionType: ActionType;
  data?: any;
  glAccounts?: any[];
}

@Component({
  selector: 'app-add-rollback',
  standalone: false,
  templateUrl: './add-rollback.component.html',
  styleUrl: './add-rollback.component.sass'
})
export class AddRollbackComponent implements OnInit, OnDestroy {
  rollbackForm!: FormGroup;
  actionType!: ActionType;
  loading = false;
  isReadonly = false;
  loadingGLAccounts = false;

  modules: Module [] = [];

  private destroy$ = new Subject<void>();
  maxDate = new Date().toISOString().split('T')[0];

  constructor(
    private dialogRef: MatDialogRef<AddRollbackComponent>,
    private notificationService: NotificationService,
    private fb: FormBuilder,
    private rollbackservice: ServiceService,
    private snackBar: MatSnackBar,
    @Inject(MAT_DIALOG_DATA) public dialogData: RollbackDialogData
  ) {}

  ngOnInit(): void {
    this.actionType = this.dialogData.actionType;

    this.rollbackForm = this.fb.group({
      id: [''],
      glMaintenanceId: [''],
      reconDate: [''],
      reason: [''],
      remarks: ['']
    });

    if (this.actionType === 'ADD') {
      this.rollbackForm.get('glMaintenanceId')?.setValidators([Validators.required]);
      this.rollbackForm.get('reconDate')?.setValidators([Validators.required]);
      this.rollbackForm.get('reason')?.setValidators([Validators.required, Validators.maxLength(500)]);
    }

    if (this.actionType === 'UPDATE') {
      this.rollbackForm.get('reason')?.setValidators([Validators.required, Validators.maxLength(500)]);
    }

    if (this.actionType === 'APPROVE' || this.actionType === 'REJECT') {
      this.rollbackForm.get('remarks')?.setValidators([Validators.required, Validators.maxLength(500)]);
    }

    // IMPORTANT
    Object.keys(this.rollbackForm.controls).forEach(key => {
      this.rollbackForm.get(key)?.updateValueAndValidity();
    });

    this.loadGLAccounts();

    if (this.dialogData.data) {
      const data = this.dialogData.data;

      this.rollbackForm.patchValue({
        id: data.id,
        reconDate: data.reconDate,
        reason: data.reason || '',
        remarks: data.remarks || ''
      });
    }
  }

  get dialogTitle(): string {
    switch (this.actionType) {
      case 'ADD': return 'Add Rollback';
      case 'UPDATE': return 'Update Rollback';
      case 'APPROVE': return 'Approve Rollback';
      case 'REJECT': return 'Reject Rollback';
      default: return 'Rollback';
    }
  }

  loadGLAccounts(): void {
    this.loading = true;

    const params = new HttpParams()
      .set('page', 0)
      .set('size', 1000)
      .set('sortBy', "id")
      .set('direction', "asc");
    this.rollbackservice
      .fetchModules(params)
      .subscribe({
        next: (res: any) => {
          this.modules = (res.result?.data || res.data || res) as Module[];

          console.log('Fetched modules:', this.modules);
          this.loading = false;
        },
        error: (err) => {
          console.error('Error loading modules', err);
          this.loading = false;
        }
      });
  }

  onModuleChange(moduleId: number): void {
    const selectedModule = this.modules.find(m => m.id === moduleId);

    if (!selectedModule) {
      this.rollbackForm.patchValue({ glMaintenanceId: [] });
      return;
    }

    const glIds = selectedModule.glMaintenances
    .filter(gl => gl.status === true) 
    .map(gl => gl.id);

    console.log('GL Maintenance IDs:', glIds);
  }

  onSubmit() {
    if (this.rollbackForm.invalid) return;

    this.loading = true;
    const formValue = this.rollbackForm.value;
    let request$;

    switch (this.actionType) {
      case 'ADD':
        const selectedModule = this.modules.find(
          m => m.id === formValue.glMaintenanceId
        );

        const glIds = selectedModule ? selectedModule.glMaintenances
          .filter(gl => gl.status === true)
          .map(gl => gl.id)
        : [];

        request$ = this.rollbackservice.createRollback({
          glMaintenanceId: glIds,
          reconDate: formValue.reconDate,
          reason: formValue.reason
        });
        break;

      case 'UPDATE':
        request$ = this.rollbackservice.updateRollback(formValue.id, { reason: formValue.reason });
        break;

      case 'APPROVE':
      case 'REJECT':
        request$ = this.rollbackservice.verifyRollback({
          entityId: formValue.id,
          action: this.actionType,
          remarks: formValue.remarks
        });
        break;
    }
    console.log('request', request$)

    request$?.subscribe({
      next: (res) => {
        console.log('submitted', res);
        const successMessage = res.message;
        this.snackBar.open(successMessage, 'Close', { duration: 2000 });
        // this.notificationService.alertSuccess(res.message);
        this.dialogRef.close('success');
      },
      error: (err) => {
        this.loading = false;
        const successMessage = err.error.message;
        this.snackBar.open(successMessage, 'Close', { duration: 2000 });
        // this.notificationService.alertError(err.error.message);
        this.dialogRef.close('error');
      }
    });
  }

  onClose() {
    this.dialogRef.close();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}