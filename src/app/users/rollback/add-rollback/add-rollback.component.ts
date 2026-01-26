import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NotificationService } from 'src/app/data/services/notification.service';
import { ServiceService } from '../../services/service.service';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subject, takeUntil, finalize } from 'rxjs';
import { MatSnackBar } from '@angular/material/snack-bar';

interface LookupItem {
  id: number;
  glName: string;
  glNumber: string;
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

  glAccounts: LookupItem[] = [];

  private destroy$ = new Subject<void>();
  maxDate = new Date().toISOString().split('T')[0];

  constructor(
    private dialogRef: MatDialogRef<AddRollbackComponent>,
    private notificationService: NotificationService,
    private fb: FormBuilder,
    private configService: ConfigshandlerService,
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
      this.rollbackForm.get('reason')?.setValidators([Validators.required]);
    }

    if (this.actionType === 'UPDATE') {
      this.rollbackForm.get('reason')?.setValidators([Validators.required]);
    }

    if (this.actionType === 'APPROVE' || this.actionType === 'REJECT') {
      this.rollbackForm.get('remarks')?.setValidators([Validators.required]);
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
    this.loadingGLAccounts = true;

    this.configService.getAllGLAccounts()
      .pipe(
        finalize(() => (this.loadingGLAccounts = false)),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res) => {
          console.log('res', res)
          const data = res?.result?.data || res || [];
          this.glAccounts = data.map((item: any) => ({
            id: item.id,
            glName: item.glName,
            glNumber: item.glNumber
          }));
          console.log('accounts', this.glAccounts);
        },
        error: () => {
          this.snackBar.open('Failed to load GL accounts', 'Close', { duration: 2000 });
        }
      });
  }

  onSubmit() {
    if (this.rollbackForm.invalid) return;

    this.loading = true;
    const formValue = this.rollbackForm.value;
    let request$;

    switch (this.actionType) {
      case 'ADD':
        request$ = this.rollbackservice.createRollback({
          glMaintenanceId: [formValue.glMaintenanceId],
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
        this.notificationService.alertSuccess(res.message);
        this.dialogRef.close('success');
      },
      error: (err) => {
        this.loading = false;
        this.notificationService.alertError(err.message);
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