import { Component, OnInit, OnDestroy, ViewChild, AfterViewInit } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { MatDialog } from '@angular/material/dialog';
import { of, Subject } from "rxjs";
import { takeUntil, finalize, debounceTime, distinctUntilChanged, switchMap, tap } from "rxjs/operators";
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
import { HttpParams } from "@angular/common/http";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";

interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

interface ExceptionRecord {
  id?: number;
  moduleTypeName: string;
  glMaintenanceName: string;
  fileName: string;
  totalRecords: number;
  totalDebit:number;
  totalCredit: number;
  status?: string;
  completedAt: string;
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
  totalDataCount = 0;
  page = 0;
  size = 10;
  sortBy = "id";
  direction = "desc";

  moduleTypes: LookupItem[] = [];
  selectedModule: LookupItem | null = null;
  glAccounts: LookupItem[] = [];
  loadingModuleTypes = false;
  loadingGLAccounts = false;
  private searchSubject = new Subject<string>();
  currentSearchTerm = '';

  summary: TransactionUploadSummary | null = null;
  showSummary = false;

  // Table properties
  columns = [
    { label: "#", field: "index" },
    { label: "GL Account", field: "glMaintenanceName", width: "14ch" },
    { label: "File Name", field: "fileName", width: "10ch" },
    { label: "Start Date", field: "startedAt", type: "date" },
    { label: "End Date", field: "completedAt", type: "date" },
    { label: "Total Records", field: "totalRecords" },
    { label: "Status", field: "status", type: "badge" },
  ];

  actions = [
    {
      label: "Download",
      icon: "drive_file_move",
      onClick: (row: ExceptionRecord) => this.downloadExceptionsFile(row),
    },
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
    private dialog: MatDialog,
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
    this.loadExceptions();
    this.searchExceptions();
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
      direction: 'asc',
      sortBy: 'moduleName',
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
    this.matchingService.getAllGlMaintenances(0, 1000, 'glName', 'asc')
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

  pageChangeEvent(event: { pageNumber: number; pageSize: number }): void {
    this.page = event.pageNumber;
    this.size = event.pageSize;    
    
    if (this.currentSearchTerm.trim()) {
      this.executeSearch(this.currentSearchTerm);
    } else {
      this.loadExceptions();
    }
  }

  private executeSearch(searchTerm: string): void {
    this.isLoading = true;
    const params = new HttpParams()
      .set('search', searchTerm)
      .set('page', this.page.toString())
      .set('size', this.size.toString())
      .set('sortBy', 'startedAt')
      .set('direction', this.direction);

    this.exceptionshandler.onboardedExceptionFileSearch(params).subscribe({
      next: (res: any) => {
        this.page = res.currentPage ?? res.result?.currentPage ?? this.page;
        const rawData = res.result?.data || res.data || [];
        this.exceptions = rawData.map((item: any, index: number) => ({
          ...item,
          index: this.page * this.size + index + 1,
        }));
        this.totalDataCount = (res as any)?.result?.totalItems ?? this.exceptions.length;
        this.isLoading = false;
        if (this.exceptions.length > 0) {
          this.snackbar.alertSuccess(res.message || 'Search completed successfully');
        }
      },
      error: (err) => {
        console.error('Error searching exceptions:', err);
        this.isLoading = false;
        const errorMsg =
          err.error?.message ||
          err.message ||
          'Failed to search exceptions';
        this.snackbar.alertError(errorMsg);
      }
    });
  }

  loadExceptions(): void {
    this.isLoading = true;

    let params = new HttpParams()
      .set('page', this.page.toString())
      .set('size', this.size.toString())
      .set('sortBy', 'startedAt')
      .set('direction', this.direction);

    this.exceptionshandler.fetchOnboardedExceptionFiles(params).subscribe({
      next: (res) => {
        const rawData = res.result?.data || res;
        this.totalDataCount = (res as any)?.result?.totalItems ?? (res as any)?.result?.totalElements;
        this.exceptions = rawData.map((item: any, index: number) => ({
          ...item,
          index: this.page * this.size + index + 1,
        }));
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error fetching exceptions:", err);
        this.isLoading = false;
        const errorMsg =
          err.error?.message ||
          err.message ||
          "Failed to load exceptions";
        this.notificationService.alertError(errorMsg);
      },
    });
  }

  searchExceptions(searchTerm?: string): void {
    if (searchTerm !== undefined) {
      this.currentSearchTerm = searchTerm?.trim() ?? '';
      this.searchSubject.next(this.currentSearchTerm);
      return;
    }

    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      switchMap(term => {
        this.isLoading = true;
        this.page = 0;
        this.currentSearchTerm = term?.trim() ?? '';

        if (!this.currentSearchTerm) {
          return of(null).pipe(
            tap(() => this.loadExceptions())
          );
        }

        let params = new HttpParams()
          .set('search', this.currentSearchTerm)
          .set('page', this.page.toString())
          .set('size', this.size.toString())
          .set('sortBy', 'startedAt')
          .set('direction', this.direction);

        return this.exceptionshandler.onboardedExceptionFileSearch(params)
      })
    ).subscribe({
      next: (res: any) => {
        if (!res) return;
        this.page = res.currentPage ?? res.result?.currentPage ?? this.page;
        const rawData = res.result?.data || res.data || [];
        this.exceptions = rawData.map((item: any, index: number) => ({
          ...item,
          index: this.page * this.size + index + 1,
        }));
        this.totalDataCount = (res as any)?.result?.totalItems ?? this.exceptions.length;
        this.isLoading = false;
        if (this.exceptions.length > 0) {
          this.snackbar.alertSuccess(res.message || 'Search completed successfully');
        }
      },
      error: (err) => {
        console.error("Error searching exceptions:", err);
        this.isLoading = false;
        const errorMsg =
          err.error?.message ||
          err.message ||
          "Failed to search exceptions";
        this.snackbar.alertError(errorMsg);
      }
    });
  }

  downloadExceptionsFile(row): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "600px",
      data: {
        title: "Download Onboarded Exception File",
        message: `Are you sure you want to download this file "${row.fileName}"? This action cannot be undone.`,
        confirmText: "Download",
        cancelText: "Cancel",
      },
    });
    
    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;
      this.exceptionshandler.downloadOnboardedExceptionFiles(row.id).pipe(
        takeUntil(this.destroy$)
      ).subscribe({
        next: (blob) => {
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `${row.fileName}`;
          link.click();
          window.URL.revokeObjectURL(url);
          this.loading = false;
          this.snackbar.showNotification(`${row.fileName} downloaded successfully`, 'snackbar-success');
        },
        error: (error) => {
          console.error('Failed to download file:', error);
          this.loading = false;
          this.snackbar.alertError(`Failed to download ${row.fileName}`);
        }
      });
    });
  }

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

  onSortChange(event: { field: string; direction: 'asc' | 'desc' | null }): void {
    this.sortBy = event.field || 'startedAt';
    this.direction = event.direction || 'desc';
    this.page = 0;
    if (this.currentSearchTerm.trim()) {
      this.executeSearch(this.currentSearchTerm);
    } else {
      this.loadExceptions();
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

          this.loadExceptions();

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

  clearFile(fileInput: HTMLInputElement): void {
    fileInput.value = '';
    this.selectedFile = null;
    this.testPassed = false;
    this.testResultMessage = '';
    this.summary = null;
  }
}