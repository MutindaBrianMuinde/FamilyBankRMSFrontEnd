import { Component, Inject } from "@angular/core";
import { Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

type ActionType = 'ADD' | 'UPDATE' | 'VIEW' | 'ACTIVATE' | 'DEACTIVATE';

interface ModuleTypeDialogData {
  actionType: ActionType;
  data?: any;
}

@Component({
  selector: 'app-add-module-types',
  standalone: false,
  templateUrl: './add-module-types.component.html',
  styleUrl: './add-module-types.component.scss'
})
export class AddModuleTypesComponent {
  moduleName: string = '';
  status: boolean = false;
  loading: boolean = false;
  actionType!: ActionType;

  constructor(
    private dialogRef: MatDialogRef<AddModuleTypesComponent>,
    private router: Router,
    private notificationService: NotificationService,
    private configservice: ConfigshandlerService,
    @Inject(MAT_DIALOG_DATA) public dialogData: ModuleTypeDialogData
  ) {}

  ngOnInit(): void {
    this.actionType = this.dialogData.actionType;

    if (this.dialogData.data) {
      this.moduleName = this.dialogData.data.moduleName;
      this.status = this.dialogData.data.status;
    }
  }

  get dialogTitle(): string {
    switch(this.actionType) {
      case 'ADD': return 'Add Module Type';
      case 'UPDATE': return 'Update Module Type';
      case 'VIEW': return 'View Module Type';
      case 'ACTIVATE': return 'Activate Module Type';
      case 'DEACTIVATE': return 'Deactivate Module Type';
      default: return 'Module Type';
    }
  }

  get isViewMode(): boolean {
    return this.actionType === 'VIEW';
  }

  onSubmit() {
    if (this.isViewMode) return;

    this.loading = true;
    const moduleData = { moduleName: this.moduleName, status: this.status };

    let request$;
    switch(this.actionType) {
      case 'ADD':
        request$ = this.configservice.createModule(moduleData);
        break;
      case 'UPDATE':
        request$ = this.configservice.createModule(this.dialogData.data.id);
        break;
      case 'ACTIVATE':
        request$ = this.configservice.createModule(this.dialogData.data.id);
        break;
      case 'DEACTIVATE':
        request$ = this.configservice.createModule(this.dialogData.data.id);
        break;
      default: return;
    }

    request$.subscribe({
      next: () => {
        this.notificationService.alertSuccess(`${this.dialogTitle} successful!`);
        this.dialogRef.close('success');
      },
      error: (err) => {
        this.loading = false;
        this.notificationService.alertError(`${this.dialogTitle} failed: ${err.message}`);
      }
    });
  }

  onClose() {
    this.dialogRef.close();
  }
}