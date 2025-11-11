import { Component } from "@angular/core";
import { Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { MatDialogRef } from '@angular/material/dialog';


@Component({
  selector: 'app-add-module-types',
  standalone: false,
  templateUrl: './add-module-types.component.html',
  styleUrl: './add-module-types.component.sass'
})
export class AddModuleTypesComponent {
  moduleName: string = '';
  status: boolean = false;
  loading: boolean = false;

  constructor(
    private dialogRef: MatDialogRef<AddModuleTypesComponent>,
    private router: Router,
    private notificationService: NotificationService,
    private configservice: ConfigshandlerService
  ) {}

  ngOnInit(): void {}

  onSubmit() {
    this.loading = true;

    const moduleData = {
      moduleName: this.moduleName,
      status: this.status,
    };

    this.configservice.createModule(moduleData).subscribe({
      next: (res) => {
        this.notificationService.alertSuccess('Module added successfully!');
        this.router.navigate(['/admin/configurations/glconfigs/module']); 
      },
      error: (err) => {
        this.loading = false;
        this.notificationService.alertError('Failed to add module: ' + err.message);
      },
      complete: () => {
        this.loading = false;
        this.dialogRef.close(); 
      }
    });
  }

  onClose() {
    this.dialogRef.close();
  }
}