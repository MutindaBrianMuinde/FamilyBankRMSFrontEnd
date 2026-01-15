import { Component, OnInit, ViewChild } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ReconService } from "../../recon.service";
import { ConfigshandlerService } from "../../../glconfigs/services/configshandler.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";

export enum OperationType {
  AMOUNT_DIFF = 'AMOUNT_DIFF',
  DATE_COMPARISON = 'DATE_COMPARISON',
  NUMERIC_COMPARISON = 'NUMERIC_COMPARISON',
  REGEX_PATTERN_MATCH = 'REGEX_PATTERN_MATCH',
  TEXT_CONTAINS = 'TEXT_CONTAINS',
  TEXT_EQUALS = 'TEXT_EQUALS',
  TEXT_NOT_EQUALS = 'TEXT_NOT_EQUALS',
  TEXT_PREFIX = 'TEXT_PREFIX',
  TEXT_SUFFIX = 'TEXT_SUFFIX'
}

export enum ConditionCategory {
  DESTINATION = 'DESTINATION',
  DESTINATION_VS_DESTINATION = 'DESTINATION_VS_DESTINATION',
  SOURCE = 'SOURCE',
  SOURCE_VS_DESTINATION = 'SOURCE_VS_DESTINATION',
  SOURCE_VS_SOURCE = 'SOURCE_VS_SOURCE'
}

interface Condition {
  id: number;
  sequenceOrder: number;
  operationType: OperationType;
  conditionCategory: ConditionCategory;
  fieldA: string;
  operator: string;
  fieldB: string;
  literalValue: string;
}

interface StatusCondition {
  id?: number;
  statusName: string;
  reason: string;
  priority: number;
  isCarriedForward: boolean;
  hasManualMatching?: boolean;
  moduleTypeId?: number;
  moduleTypeName?: string;
  conditions: Condition[];
  conditionsCount?: number;
  createdAt?: any[];
  createdBy?: string;
  updatedAt?: any[];
  updatedBy?: string;
  isActive?: boolean;
  status?: boolean;
}

@Component({
  selector: 'app-recon-status',
  standalone: false,
  templateUrl: './recon-status.component.html',
  styleUrls: ['./recon-status.component.scss']
})
export class ReconStatusComponent implements OnInit {
  
  displayedColumns: string[] = [
    "id",
    "statusName",
    "reason",
    "priority",
    "moduleTypeName",
    "isCarriedForward",
    "conditionsCount",
    "actions"
  ];

  dataSource!: MatTableDataSource<StatusCondition>;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  isLoading = true;
  statusConditions: StatusCondition[] = [];

  columns = [
    { label: "ID", field: "index" },
    { label: "Status", field: "statusName" },
    { label: "Reason", field: "reason" },
    { label: "Priority", field: "priority" },
    { label: "Module Name", field: "moduleTypeName" },
    { label: "Carried Forward", field: "isCarriedForward" },
    { label: "Conditions Count", field: "conditionsCount" },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: StatusCondition) => this.viewStatusCondition(row),
    },
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: StatusCondition) => this.editStatusCondition(row),
    },
    {
      label: "Delete",
      icon: "delete",
      onClick: (row: StatusCondition) => this.deleteStatusCondition(row),
    },
  ];

  tableHeaderButtons = [
    { id: "create", label: "Add", icon: "add", variant: "gradient" },
    // { id: "refresh", label: "Refresh", icon: "refresh", variant: "danger" },
  ];

  page = 0;
  size = 10;
  sortBy = "statusName";
  direction = "asc";

  constructor(
    private dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private reconService: ReconService,
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    this.getStatusConditions();
  }

  /**
   * Load Status Conditions from API
   * 
   * 
  loadStatusConditions(): void {
    this.isLoading = true;
    
    this.reconService.getAllStatusConditions(this.currentPage, this.pageSize).subscribe({
      next: (res) => {
        console.log('API Response:', res);
        
        // Extract data from response structure
        const statusData = res.data || [];
        this.totalItems = res.totalItems || 0;
        this.totalPages = res.totalPages || 0;
        this.currentPage = res.currentPage || 0;
        
        // Process data to ensure proper structure
        this.statusConditions = statusData.map((item: any) => ({
          id: item.id,
          statusName: item.statusName,
          reason: item.reason,
          priority: item.priority,
          isCarriedForward: item.isCarriedForward,
          hasManualMatching: item.hasManualMatching || false,
          moduleTypeId: item.moduleTypeId,
          moduleTypeName: item.moduleTypeName || 'N/A', // You might need to fetch this separately
          conditions: item.conditions || [],
          createdAt: item.createdAt,
          createdBy: item.createdBy,
          updatedAt: item.updatedAt,
          updatedBy: item.updatedBy,
          isActive: item.isActive
        }));
        
        this.dataSource.data = this.statusConditions;
        
        // Set up paginator
        if (this.paginator) {
          this.paginator.length = this.totalItems;
          this.paginator.pageIndex = this.currentPage;
          this.paginator.pageSize = this.pageSize;
          this.dataSource.paginator = this.paginator;
        }
        
        // Set up sort
        if (this.sort) {
          this.dataSource.sort = this.sort;
        }
        
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error fetching status conditions:', err);
        this.isLoading = false;
        const errorMsg = err.error?.message || err.message || 'Failed to load status conditions';
        this.notificationService.alertError(errorMsg);
      }
    });
  }

   */
  getStatusConditions(): void {
    this.isLoading = true;
    this.reconService
      .getAllStatusConditions(this.page, this.size)
      .subscribe({
        next: (res: any) => {
          // Extract data from response structure
          const rawData = res.result?.data || res.data || [];
          
          // Process data to ensure proper structure and add conditions count
          this.statusConditions = rawData.map((item: any) => ({
            id: item.id,
            statusName: item.statusName,
            reason: item.reason,
            priority: item.priority,
            isCarriedForward: item.isCarriedForward,
            hasManualMatching: item.hasManualMatching || false,
            moduleTypeId: item.moduleTypeId,
            moduleTypeName: item.moduleTypeName || 'N/A',
            conditions: item.conditions || [],
            conditionsCount: (item.conditions || []).length,
            createdAt: item.createdAt,
            createdBy: item.createdBy,
            updatedAt: item.updatedAt,
            updatedBy: item.updatedBy,
            isActive: item.isActive,
            status: item.status ?? item.isActive
          }));

          this.dataSource = new MatTableDataSource(this.statusConditions);
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;
          this.isLoading = false;
        },
        error: (err) => {
          console.error("Error loading status conditions:", err);
          this.snackbar.alertError(
            "Failed to load status conditions: " + (err.error?.message || err.message)
          );
          this.isLoading = false;
        },
      });
  }

  refresh(): void {
    this.getStatusConditions();
  }

  applyFilter(event: Event | string): void {
    let filterValue = "";
    if (typeof event === "string") {
      filterValue = event;
    } else {
      filterValue = (event.target as HTMLInputElement).value;
    }
    
    if (this.dataSource) {
      this.dataSource.filter = filterValue.trim().toLowerCase();

      if (this.dataSource.paginator) {
        this.dataSource.paginator.firstPage();
      }
    }
  }

addStatusCondition(): void {
  this.router.navigate(['/admin/configurations/recon-status'], { 
    state: { function_type: 'ADD' } 
  });
}

 viewStatusCondition(row: StatusCondition): void {
  this.router.navigate(['/admin/configurations/recon-status'], { 
    state: { function_type: 'VIEW', data: row } 
  });
}

 editStatusCondition(row: StatusCondition): void {
  this.router.navigate(['/admin/configurations/recon-status'], { 
    state: { function_type: 'EDIT', data: row } 
  });
}

   deleteStatusCondition(row: any) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        width: "600px",
        data: {
          title: "Delete Status",
          message: `Are you sure you want to delete the status "${row.statusName}"? This action cannot be undone.`,
          confirmText: "Delete",
          cancelText: "Cancel",
          // isWarning: true   // makes the confirm button red
        },
      });
  
      dialogRef.afterClosed().subscribe((result) => {
        if (result) {
          // User clicked "Delete"
          this.configService.deleteModuleType(row.id).subscribe({
            next: () => {
              this.snackbar.alertSuccess(
                `Module type "${row.moduleName}" deleted successfully!`
              );
              this.refresh(); // reload table
            },
            error: (err) => {
              console.error("Delete failed:", err);
              this.snackbar.alertError(
                `Failed to delete module type: ${err.message}`
              );
            },
          });
        }
      });
    }

  getCarriedForwardClass(isCarriedForward: boolean): string {
    return isCarriedForward ? 'badge-success' : 'badge-warning';
  }

  getCarriedForwardText(isCarriedForward: boolean): string {
    return isCarriedForward ? 'Yes' : 'No';
  }

  getPriorityClass(priority: number): string {
    if (priority <= 3) return 'badge-danger';
    if (priority <= 6) return 'badge-warning';
    return 'badge-info';
  }
}