import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, ViewChild } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatMenuTrigger } from "@angular/material/menu";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { UserError } from "../../../../shared/data/error";
import { ConfigshandlerService } from "../services/configshandler.service";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";

@Component({
  selector: 'app-subsidiary',
  // imports: [],
  templateUrl: './subsidiary.component.html',
  styleUrl: './subsidiary.component.sass',
   standalone: false
})
export class SubsidiaryComponent implements OnInit {
  subsidiaryForm: FormGroup;
  functionType: 'ADD' | 'UPDATE' | 'VIEW' | 'DELETE' | 'ACTIVATE';
  subsidiaryData: any;
  isLoading: boolean = false;
  isViewMode: boolean = false;
  isDeleteMode: boolean = false;
  pageTitle: string = 'Add Subsidiary';

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService
  ) {
    // Get navigation state
    const navigation = this.router.getCurrentNavigation();
    if (navigation?.extras?.state) {
      this.functionType = navigation.extras.state['function_type'];
      this.subsidiaryData = navigation.extras.state['data'];
    }
  }

  ngOnInit(): void {
    this.initializeForm();
    this.setPageMode();
    
    if (this.subsidiaryData) {
      this.populateForm();
    }
  }

  initializeForm(): void {
    this.subsidiaryForm = this.fb.group({
      subsidiaryName: ['', [Validators.required, Validators.maxLength(100)]],
      subsidiaryCode: ['', [Validators.required, Validators.maxLength(64)]],
      shortName: ['', [Validators.required, Validators.maxLength(5)]]
    });
  }

  setPageMode(): void {
    switch (this.functionType) {
      case 'VIEW':
        this.pageTitle = 'View Subsidiary';
        this.isViewMode = true;
        this.subsidiaryForm.disable();
        break;
      case 'UPDATE':
        this.pageTitle = 'Edit Subsidiary';
        this.isViewMode = false;
        break;
      case 'DELETE':
        this.pageTitle = 'Deactivate Subsidiary';
        this.isDeleteMode = true;
        this.subsidiaryForm.disable();
        break;
      case 'ACTIVATE':
        this.pageTitle = 'Activate Subsidiary';
        this.isDeleteMode = false;
        this.subsidiaryForm.disable();
        break;
      default:
        this.pageTitle = 'Add Subsidiary';
        this.isViewMode = false;
    }
  }

  populateForm(): void {
    if (this.subsidiaryData) {
      this.subsidiaryForm.patchValue({
        subsidiaryName: this.subsidiaryData.name,
        subsidiaryCode: this.subsidiaryData.code,
        shortName: this.subsidiaryData.shortName
      });
    }
  }

  onSubmit(): void {
    if (this.subsidiaryForm.invalid && !this.isDeleteMode) {
      this.snackbar.showNotification('error', 'Please fill all required fields');
      return;
    }

    this.isLoading = true;

    switch (this.functionType) {
      case 'ADD':
        this.createSubsidiary();
        break;
      case 'UPDATE':
        this.updateSubsidiary();
        break;
      case 'DELETE':
        this.deleteSub();
        break;
      // case 'ACTIVATE':
      //   this.activateSubsidiary();
      //   break;
    }
  }

  createSubsidiary(): void {
    const payload = this.subsidiaryForm.value;
    
    this.configService.createSubsidiary(payload).subscribe(
      (res) => {
        this.isLoading = false;
        this.snackbar.showNotification('success', 'Subsidiary added successfully');
        this.router.navigate(['/admin/subsidiaries']);
      },
      (err) => {
        this.isLoading = false;
        this.snackbar.showNotification('error', err.message || 'Failed to add subsidiary');
      }
    );
  }

  updateSubsidiary(): void {
    const payload = {
      ...this.subsidiaryForm.value,
      id: this.subsidiaryData.id
    };
    
    this.configService.updateSubsidiary(this.subsidiaryData.id, payload).subscribe(
      (res) => {
        this.isLoading = false;
        this.snackbar.showNotification('success', 'Subsidiary updated successfully');
        this.router.navigate(['/admin/subsidiaries']);
      },
      (err) => {
        this.isLoading = false;
        this.snackbar.showNotification('error', err.message || 'Failed to update subsidiary');
      }
    );
  }

  deleteSub(): void {
    this.configService.deleteSub(this.subsidiaryData.id).subscribe(
      (res) => {
        this.isLoading = false;
        this.snackbar.showNotification('success', 'Subsidiary deactivated successfully');
        this.router.navigate(['/admin/subsidiaries']);
      },
      (err) => {
        this.isLoading = false;
        this.snackbar.showNotification('error', err.message || 'Failed to deactivate subsidiary');
      }
    );
  }

  // activateSubsidiary(): void {
  //   this.configService.activateSubsidiary(this.subsidiaryData.id).subscribe(
  //     (res) => {
  //       this.isLoading = false;
  //       this.snackbar.showNotification('success', 'Subsidiary activated successfully');
  //       this.router.navigate(['/admin/subsidiaries']);
  //     },
  //     (err) => {
  //       this.isLoading = false;
  //       this.snackbar.showNotification('error', err.message || 'Failed to activate subsidiary');
  //     }
  //   );
  // }

  onCancel(): void {
    this.router.navigate(['/admin/subsidiaries']);
  }

  get f() {
    return this.subsidiaryForm.controls;
  }
}