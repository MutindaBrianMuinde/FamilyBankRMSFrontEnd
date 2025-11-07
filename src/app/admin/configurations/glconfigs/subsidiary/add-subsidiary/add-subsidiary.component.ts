import { Component, OnInit } from "@angular/core";
import { FormBuilder, UntypedFormGroup } from "@angular/forms";
import { Router } from "@angular/router";
import { takeUntil } from "rxjs";
import { TokenStorageService } from "src/app/core/service/token-storage.service";
import { NotificationService } from "src/app/data/services/notification.service";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { FormsModule } from '@angular/forms'; // Import FormsModule
import { MatDialogRef } from '@angular/material/dialog';


// import { Privilege } from "../../data/types/privilege";
import { NestedTreeControl } from "@angular/cdk/tree";
import { MatTreeNestedDataSource } from "@angular/material/tree";
import { SelectionModel } from "@angular/cdk/collections";
// import { UserError } from "../../../../shared/data/error";
import { UserError } from "../../../../../shared/data/error";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { MatFormField, MatLabel } from "@angular/material/form-field";
import { ComponentsModule } from "src/app/shared/components/components.module";

@Component({
  selector: 'app-add-subsidiary',
  templateUrl: './add-subsidiary.component.html',
  styleUrls: ['./add-subsidiary.component.css'],
  standalone: false,
  // imports: [MatFormField, ComponentsModule, MatLabel]
})
export class AddSubsidiaryComponent  {
  subsidiaryName: string = '';
  subsidiaryCode: string = '';
  shortName: string = '';
  loading: boolean = false;

  constructor(
    private dialogRef: MatDialogRef<AddSubsidiaryComponent>,
    private router: Router,
    private notificationService: NotificationService,
    private configservice: ConfigshandlerService // Ensure you have a service to handle the API request
  ) {}

  ngOnInit(): void {}

  onSubmit() {
    this.loading = true;

    const subsidiaryData = {
      subsidiaryName: this.subsidiaryName,
      subsidiaryCode: this.subsidiaryCode,
      shortName: this.shortName,
    };

    this.configservice.createSubsidiary(subsidiaryData).subscribe({
      next: (res) => {
        this.notificationService.alertSuccess('Subsidiary added successfully!');
        this.router.navigate(['/admin/configurations/subsidiary']); // Navigate to the appropriate route
      },
      error: (err) => {
        this.loading = false;
        this.notificationService.alertError('Failed to add subsidiary: ' + err.message);
      },
      complete: () => {
        this.loading = false;
      }
    });
  }

    onClose() {
    this.dialogRef.close(); 
  }
}