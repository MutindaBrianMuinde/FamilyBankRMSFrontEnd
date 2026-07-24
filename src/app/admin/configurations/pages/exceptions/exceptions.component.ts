import { Component, OnInit, OnDestroy, ViewChild, AfterViewInit } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { takeUntil, finalize } from "rxjs/operators";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { SelectionModel } from "@angular/cdk/collections";
import { NotificationToastService as NotificationService } from "src/app/data/services/notification-toast.service";
import { ConfigshandlerService } from "../../glconfigs/services/configshandler.service";
import { ReconService } from "../../recon-status/recon.service";
import { MatchingConfigurationsService } from "../../matching-configurations.service";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { SnackbarService } from "src/app/shared/services/snackbar.service";

interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

interface ExceptionRecord {
  id?: number;
  moduleTypeId: number;
  moduleName?: string;
  glMaintenanceId: number;
  glName?: string;
  fileName: string;
  uploadDate?: string;
  status?: string;
}

interface TransactionUploadSummary {
  totalRecords: number;
  totalDebit: number;
  totalCredit: number;
  glBalance: number;
}

@Component({
  standalone: false,
  selector: "app-exceptions",
  templateUrl: "./exceptions.component.html",
  styleUrl: "./exceptions.component.scss",
})
export class ExceptionsComponent implements OnInit, OnDestroy, AfterViewInit {
  protected readonly permissionsReference = PermissionsReference;
  onboardForm: FormGroup;
  loading = false;
  saveToDb = false;
  testPassed = false;
  testResultMessage = "";
  selectedFile: File | null = null;
  page = 0;
  size = 1000;
  sortBy = "id";
  direction = "desc";

  moduleTypes: LookupItem[] = [];
  selectedModule: LookupItem | null = null;
  glAccounts: LookupItem[] = [];
  loadingModuleTypes = false;
  loadingGLAccounts = false;

  summary: TransactionUploadSummary | null = null;
  showSummary = false;


  // Table properties
  columns = [
    { label: "#", field: "index" },
    { label: "Module Type", field: "moduleName" },
    { label: "GL Account", field: "glName" },
    { label: "File Name", field: "fileName" },
    { label: "Upload Date", field: "uploadDate" },
    {
      label: "Status",
      field: "status",
      type: "badge",
    },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: ExceptionRecord) => this.viewException(row),
    },
    // {
    //   label: "Delete",
    //   icon: "delete",
    //   onClick: (row: ExceptionRecord) => this.deleteException(row),
    // },
  ];

  dataSource: MatTableDataSource<ExceptionRecord>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  selection = new SelectionModel<ExceptionRecord>(true, []);

  isLoading: boolean = true;
  exceptions: ExceptionRecord[] = [];

  private destroy$ = new Subject<void>();

  downloadingTemplate = false;
  templateDownloaded = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private notificationService: NotificationService,
    private exceptionshandler: ReconService,
    private configservice: ConfigshandlerService,
    private matchingService: MatchingConfigurationsService,
    private snackbar: SnackbarService,
  ) {
    this.onboardForm = this.createForm();
    this.dataSource = new MatTableDataSource<ExceptionRecord>([]);
  }

  ngOnInit(): void {
    this.loadModuleTypes();
    this.onboardForm.get('moduleTypeId')?.valueChanges
    .pipe(takeUntil(this.destroy$))
    .subscribe((moduleTypeId: number) => {
      if (moduleTypeId) {
        this.loadGLAccountsByModuleType(moduleTypeId);
      } else {
        // Reset GL list and selection when module type is cleared
        this.glAccounts = [];
        this.onboardForm.get('glMaintenanceId')?.setValue(null);
      }
    });
    this.loadGLAccounts();
    // this.loadExceptions();
  }

  ngAfterViewInit(): void {
    if (this.dataSource) {
      setTimeout(() => {
        this.dataSource.paginator = this.paginator;
        this.dataSource.sort = this.sort;
      });
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createForm(): FormGroup {
    return this.fb.group({
      moduleTypeId: [null, Validators.required],
      glMaintenanceId: [null, Validators.required],
    });
  }

  private loadModuleTypes(searchTerm?: string): void {
    this.loadingModuleTypes = true;

    // Replace with actual service call to get module types
    const params = {
      page: 0,
      size: 1000,
      direction: 'desc',
      sortBy: 'id',
      keyword: searchTerm ? searchTerm : ''
    };

    this.configservice
      .searchAllModuleTypes(params)
      .pipe(
        finalize(() => (this.loadingModuleTypes = false)),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res) => {
          const data = (res?.data || []);
          this.moduleTypes = Array.isArray(data)
            ? data.filter((module: any) => module.status === true).map((item: any) => ({
              id: item.id,
              name: item.name || item.moduleName,
            }))
            : [];
        },
        error: (error) => {
          console.error("Error loading module types:", error);
          this.snackbar.alertError("Failed to load module types");
        },
      });
  }

  onModuleChange(moduleId: number): void {
    this.selectedModule = this.moduleTypes.find(m => m.id === moduleId) || null;
  }

  private loadGLAccountsByModuleType(moduleTypeId: number): void {
    this.loadingGLAccounts = true;

    this.configservice.getGLAccountsByModuleType(moduleTypeId)
      .pipe(
        finalize(() => (this.loadingGLAccounts = false)),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (response) => {
          const data = response?.result || response || [];

          this.glAccounts = Array.isArray(data)
            ? data
                .filter((item: any) => item.status === true)
                .map((item: any) => ({
                  id: item.id,
                  name: item.glName,
                  code: item.glNumber,
                }))
            : [];

          // reset selected GL when module changes
          this.onboardForm.get('glMaintenanceId')?.setValue(null);
        },
        error: (error) => {
          console.error("Error loading GLs by module type:", error);
          this.glAccounts = [];
          this.snackbar.alertError("Failed to load GL accounts for selected module type");
        },
      });
  }

  private loadGLAccounts(): void {
    this.loadingGLAccounts = true;
    this.matchingService.getAllGlMaintenances(0, 1000, 'id', 'desc')
      .pipe(
        finalize(() => (this.loadingGLAccounts = false)),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (response) => {
          const data = response || [];
          this.glAccounts = Array.isArray(data)
            ? data
            .filter((item: any) => item.status === true) 
            .map((item: any) => ({
              id: item.id,
              name: item.glName,
              code: item.glNumber,
            }))
            : [];
        },
        error: (error) => {
          console.error("Error loading GL accounts:", error);
          this.snackbar.alertError("Failed to load GL accounts");
        },
      });
  }

  checkGlAccountsOnClick() {
    if (this.glAccounts.length === 0) {
      this.snackbar.alertError('No GL accounts found for this module type');
    }
  }

  // loadExceptions(): void {
  //   this.isLoading = true;

  //   // Replace with actual service call to get exceptions
  //   this.configservice.getAllExceptions().subscribe({
  //     next: (res) => {
  //       this.exceptions = res.result?.data || res;
  //       this.dataSource.data = this.exceptions;

  //       setTimeout(() => {
  //         if (this.paginator) {
  //           this.dataSource.paginator = this.paginator;
  //         }
  //         if (this.sort) {
  //           this.dataSource.sort = this.sort;
  //         }
  //       });

  //       this.isLoading = false;
  //     },
  //     error: (err) => {
  //       console.error("Error fetching exceptions:", err);
  //       this.isLoading = false;
  //       const errorMsg =
  //         err.error?.message ||
  //         err.message ||
  //         "Failed to load exceptions";
  //       this.notificationService.alertError(errorMsg);
  //     },
  //   });
  // }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      const allowedTypes = [
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "text/csv",
        "text/plain",
        "application/xml",
        "text/xml",
        "application/pdf",
      ];

      const allowedExtensions = [".xls", ".xlsx", ".csv", ".txt", ".xml", ".pdf"];
      const fileExtension = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();

      if (allowedTypes.includes(file.type) || allowedExtensions.includes(fileExtension)) {
        this.selectedFile = file;
        this.testPassed = false;
        this.testResultMessage = "";
        this.snackbar.showNotification(`File selected: ${file.name}`, 'snackbar-success');
      } else {
        this.snackbar.alertError("Please select a valid file format");
        event.target.value = "";
        this.selectedFile = null;
      }
    }
  }

  
  // Template download
  downloadTemplate(): void {
    this.downloadingTemplate = true;
    this.configservice.downloadExceptionsTemplate().pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Exceptions_Template_${new Date().getTime()}.xlsx`;
        link.click();
        window.URL.revokeObjectURL(url);
        this.templateDownloaded = true;
        this.downloadingTemplate = false;
        this.snackbar.showNotification('Template downloaded successfully', 'snackbar-success');
      },
      error: (error) => {
        console.error('Failed to download template:', error);
        this.downloadingTemplate = false;
        this.snackbar.alertError('Failed to download template');
      }
    });
  }

  onTest(): void {
    if (!this.onboardForm.valid || !this.selectedFile) {
      this.onboardForm.markAllAsTouched();
      this.snackbar.alertError("Please complete all required fields and select a file");
      return;
    }

    this.loading = true;
    this.saveToDb = false;
    this.testPassed = false;
    this.testResultMessage = "";

    const formData = new FormData();
    formData.append("file", this.selectedFile);

    const moduleTypeId = this.onboardForm.value.moduleTypeId;
    const glMaintenanceId = this.onboardForm.value.glMaintenanceId;

    this.exceptionshandler.onboardExceptions(moduleTypeId, glMaintenanceId, false, formData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.loading = false;
          this.testPassed = true;
          this.testResultMessage = res.message;

          this.summary = {
            totalRecords: res.totalTransactions,
            totalDebit: res.totalDebit,
            totalCredit: res.totalCredit,
            glBalance: res.glBalance,
          };

          this.showSummary = true;

          this.snackbar.showNotification(this.testResultMessage, 'snackbar-success');
        },
        error: (error: any) => {
          console.error("Test failed:", error);
          this.loading = false;
          this.testPassed = false;
          const errorMessage = error?.error?.message || error?.message || "Test failed. Please check your file and try again.";
          this.testResultMessage = errorMessage;
          this.snackbar.alertError(errorMessage);
        },
      });
  }

  onSubmit(): void {
    if (!this.onboardForm.valid || !this.selectedFile || !this.testPassed) {
      this.onboardForm.markAllAsTouched();
      if (!this.testPassed) {
        this.snackbar.alertError("Please run a test before submitting");
      } else {
        this.snackbar.alertError("Please complete all required fields and select a file");
      }
      return;
    }

    this.loading = true;
    this.saveToDb = true;

    const formData = new FormData();
    formData.append("file", this.selectedFile);

    const moduleTypeId = this.onboardForm.value.moduleTypeId;
    const glMaintenanceId = this.onboardForm.value.glMaintenanceId;

    this.exceptionshandler.onboardExceptions(moduleTypeId, glMaintenanceId, true, formData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.loading = false;
          this.saveToDb = false;

          this.summary = {
            totalRecords: res.totalTransactions,
            totalDebit: res.totalDebit,
            totalCredit: res.totalCredit,
            glBalance: res.glBalance,
          };

          this.showSummary = true;

          this.snackbar.showNotification(res.message, 'snackbar-success');

          this.onboardForm.reset();
          this.selectedFile = null;
          this.testPassed = true;
          this.testResultMessage = res.message;
        },
        error: (error: any) => {
          console.error("Submission failed:", error);
          this.loading = false;
          this.saveToDb = false;
          const errorMessage = error?.error?.message || error?.message || "Failed to upload exception file";
          this.snackbar.alertError(errorMessage);
        },
      });
  }

  viewException(row: ExceptionRecord): void {
    // Implement view logic - could open a dialog or navigate
    console.log("View exception:", row);
    this.notificationService.alertInfo("View functionality to be implemented");
  }

  // deleteException(row: ExceptionRecord): void {
  //   if (
  //     confirm(
  //       `Are you sure you want to delete this exception record?`
  //     )
  //   ) {
  //     this.configservice.deleteException(row.id).subscribe({
  //       next: (response) => {
  //         this.notificationService.alertSuccess(
  //           "Exception record deleted successfully"
  //         );
  //         this.loadExceptions();
  //       },
  //       error: (err) => {
  //         const errorMsg =
  //           err.error?.message || "Failed to delete exception record";
  //         this.notificationService.alertError(errorMsg);
  //       },
  //     });
  //   }
  // }

  onCancel(): void {
    this.router.navigate(['/admin/configurations']);
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;

    if (!this.dataSource) {
      return;
    }

    this.dataSource.filter = filterValue.trim().toLowerCase();

    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  clearFile(fileInput: HTMLInputElement): void {
    fileInput.value = '';
    this.selectedFile = null;
    this.testPassed = false;
    this.testResultMessage = '';
    this.summary = null;
  }
}