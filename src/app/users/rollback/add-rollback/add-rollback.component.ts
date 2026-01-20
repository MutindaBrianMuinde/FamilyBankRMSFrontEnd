import { Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NotificationService } from 'src/app/data/services/notification.service';
import { ServiceService } from '../../services/service.service';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';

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
export class AddRollbackComponent {
  actionType!: ActionType;
  loading = false;
  isReadonly = false;

  // Form fields
  glMaintenanceId!: number;
  reconDate!: string;
  reason: string = '';
  remarks: string = '';
  glAccounts: any[] = []; // GL maintenance accounts for select dropdown

  constructor(
    private dialogRef: MatDialogRef<AddRollbackComponent>,
    private notificationService: NotificationService,
    private configService: ConfigshandlerService,
    private rollbackservice: ServiceService,
     @Inject(MAT_DIALOG_DATA) public dialogData: RollbackDialogData
  ) {}

  ngOnInit(): void {
    this.actionType = this.dialogData.actionType;
    this.loadGLMaintanance();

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

  loadGLMaintanance(): void {
    this.loading = true;
    this.configService.getAllGLAccounts().subscribe({
      next: (res) => {
        // ✅ populate the SAME array used in HTML
        this.glAccounts = res.result?.data || [];
        this.loading = false;
      },
      error: (err) => {
        console.error('Error fetching GL accounts:', err);
        this.loading = false;
      },
    });
  }

  onSubmit() {
    this.loading = true;

    let request$;

    switch(this.actionType) {
      case 'ADD':
        const createBody = {
          glMaintenanceId: this.glMaintenanceId,
          reconDate: this.reconDate,
          reason: this.reason // assuming "reason" is actually the reason
        };
        request$ = this.rollbackservice.createRollback(createBody);
        break;

      case 'UPDATE':
        request$ = this.rollbackservice.updateRollback(
          this.dialogData.data.id,
          this.reason 
        );
        break;

      case 'APPROVE':
        request$ = this.rollbackservice.verifyRollback(
          this.dialogData.data.id,
          'APPROVE',
          this.remarks 
        );
        break;

      case 'REJECT':
        request$ = this.rollbackservice.verifyRollback(
          this.dialogData.data.id,
          'REJECT',
          this.remarks 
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
}
