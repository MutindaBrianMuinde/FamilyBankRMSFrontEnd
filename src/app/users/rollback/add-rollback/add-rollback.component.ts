import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NotificationService } from 'src/app/data/services/notification.service';
import { ServiceService } from '../../services/service.service';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { debounceTime, distinctUntilChanged, finalize, map, Observable, startWith, Subject, takeUntil } from 'rxjs';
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
  glAccounts?: any[]; // Pass gl maintenance accounts
}

@Component({
  selector: 'app-add-rollback',
  standalone: false,
  templateUrl: './add-rollback.component.html',
  styleUrl: './add-rollback.component.sass'
})
export class AddRollbackComponent implements OnInit, OnDestroy{
  rollbackForm!: FormGroup;
  actionType: ActionType;
  loading = false;
  isReadonly = false;
  loadingGLAccounts = false;

  // Form fields
  glMaintenanceId!: number;
  reconDate!: string;
  reason: string = '';
  filteredGLAccounts!: Observable<LookupItem[]>;
  selectedGLAccountId!: number;
  remarks: string = '';
  glAccounts: any[] = []; 

  private destroy$ = new Subject<void>();
  maxDate = new Date().toISOString().split("T")[0];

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
      id:[''],
      glMaintenanceId: ['', Validators.required],
      reconDate: ['', Validators.required],
      reason: ['', Validators.required],
      remarks: ['']
    });

    this.setupAutocomplete();
    this.loadGLAccounts();

    if (this.dialogData.data) {
      const data = this.dialogData.data;
      this.glMaintenanceId = data.glMaintenanceId;
      this.reconDate = data.reconDate;
      this.reason = data.reason || '';
      this.remarks = data.remarks || '';
    }
  }

  get dialogTitle(): string {
    switch(this.actionType) {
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
          const data = res?.result?.data || res || [];
          this.glAccounts = data.map((item: any) => ({
            id: item.id,
            glName: item.glName,
            glNumber: item.glNumber
          }));
        },
        error: () => {
          this.snackBar.open('Failed to load GL accounts', 'Close', { duration: 2000 });
        }
      });
  }

  private filterGLAccounts(value: any): LookupItem[] {
    const filterValue =
      typeof value === 'string'
        ? value.toLowerCase()
        : value?.glName?.toLowerCase() || '';

    return this.glAccounts.filter(gl =>
      gl.glName.toLowerCase().includes(filterValue) ||
      gl.glNumber.toLowerCase().includes(filterValue)
    );
  }

  private setupAutocomplete(): void {
    this.filteredGLAccounts = this.rollbackForm
      .get('glMaintenanceId')!
      .valueChanges.pipe(
        startWith(''),
        debounceTime(300),
        distinctUntilChanged(),
        map(value =>
          typeof value === 'string'
            ? this.filterGLAccounts(value)
            : this.glAccounts
        )
      );
  }

  onGLAccountSelected(event: any): void {
    const gl = event.option.value as LookupItem;

    // store ID for backend
    this.selectedGLAccountId = gl.id;

    // keep display value
    this.rollbackForm.get('glMaintenanceId')!.setValue(gl);
  }

  displayGLAccount = (item: LookupItem): string => {
    return item ? `${item.glName} (${item.glNumber})` : '';
  };

  onSubmit() {
    this.loading = true;
    let request$;
    
    const formValue = this.rollbackForm.value;

    switch(this.actionType) {
      case 'ADD':

        const createBody = {
          glMaintenanceId: this.selectedGLAccountId,
          reconDate: formValue.reconDate,
          reason: formValue.reason
        };
        console.log('Create Body:', createBody);
        request$ = this.rollbackservice.createRollback(createBody);
        break;

      case 'UPDATE':
        request$ = this.rollbackservice.updateRollback(
          formValue.id,
          formValue.reason
        );
        break;

      case 'APPROVE':
        request$ = this.rollbackservice.verifyRollback(
          formValue.id,
          'APPROVE',
          formValue.remarks 
        );
        break;

      case 'REJECT':
        request$ = this.rollbackservice.verifyRollback(
          formValue.id,
          'REJECT',
          formValue.remarks 
        );
        break;

      default: return;
    }

    request$.subscribe({
      next: (res) => {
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
