import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, ViewChild, AfterViewInit } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatMenuTrigger } from "@angular/material/menu";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { AddStatusConditionsComponent } from "../add-status-conditions/add-status-conditions.component";
import { ReconService } from "../../recon.service";
import { ConfigshandlerService } from "../../../glconfigs/services/configshandler.service";

export enum OperationType {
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
  id: number;
  statusName: string;
  reason: string;
  priority: number;
  isCarriedForward: boolean;
  hasManualMatching?: boolean;
  moduleTypeId?: number;
  moduleTypeName?: string;
  conditions: Condition[];
  createdAt?: any[];
  createdBy?: string;
  updatedAt?: any[];
  updatedBy?: string;
  isActive?: boolean;
}

@Component({
  selector: 'app-recon-status',
  standalone: false,
  templateUrl: './recon-status.component.html',
  styleUrls: ['./recon-status.component.scss']
})
export class ReconStatusComponent implements OnInit, AfterViewInit {
  
  displayedColumns: string[] = [
    "statusName",
    "reason",
    "priority",
    "moduleTypeName",
    "isCarriedForward",
    "conditionsCount",
    "actions"
  ];

  dataSource: MatTableDataSource<StatusCondition>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;
  
  contextMenu: MatMenuTrigger;
  contextMenuPosition = { x: "0px", y: "0px" };
  selection = new SelectionModel<StatusCondition>(true, []);
  
  data: any;
  error: any;
  isLoading: boolean = true;
  statusConditions: StatusCondition[] = [];
  
  // Module types cache for mapping
  moduleTypes: any[] = [];
  
  // Pagination
  currentPage: number = 0;
  pageSize: number = 10;
  sortField: string = "statusName";
  sortDirection: string = "asc";
  totalItems: number = 0;
  totalPages: number = 0;

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private reconService: ReconService,
    private notificationService: NotificationService
  ) {
    this.dataSource = new MatTableDataSource<StatusCondition>([]);
  }

  ngOnInit(): void {
    this.loadModuleTypes();
  }

  ngAfterViewInit(): void {
    if (this.dataSource) {
      setTimeout(() => {
        this.dataSource.paginator = this.paginator;
        this.dataSource.sort = this.sort;
      });
    }
  }

  /**
   * Load Module Types for mapping
   */
  loadModuleTypes(): void {
    this.configService.getAllModuleTypes(0, 1000, 'id', 'asc').subscribe({
      next: (response) => {
        const data = response.result?.data || response;
        this.moduleTypes = Array.isArray(data) ? data.map((item: any) => ({
          id: item.id,
          name: item.name || item.moduleName
        })) : [];
        
        // After module types are loaded, load status conditions
        this.loadStatusConditions();
      },
      error: (error) => {
        console.error('Error loading module types:', error);
        this.notificationService.alertError('Failed to load module types');
        // Still try to load status conditions
        this.loadStatusConditions();
      }
    });
  }

  /**
   * Get module type name by ID
   */
  getModuleTypeName(moduleTypeId: number): string {
    if (!moduleTypeId) return 'N/A';
    const moduleType = this.moduleTypes.find(mt => mt.id === moduleTypeId);
    return moduleType ? moduleType.name : `ID: ${moduleTypeId}`;
  }

  /**
   * Load Status Conditions from API
   */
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
          moduleTypeName: this.getModuleTypeName(item.moduleTypeId), // Map module type ID to name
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

  /**
   * Refresh the table data
   */
  refresh(): void {
    this.currentPage = 0;
    this.loadModuleTypes(); // Reload module types and then status conditions
  }

  /**
   * Open Add Status Condition Dialog
   */
  addStatusCondition(): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '95vw';
    dialogConfig.maxWidth = '1200px';
    dialogConfig.maxHeight = '90vh';
    dialogConfig.panelClass = 'status-condition-dialog';
    dialogConfig.data = {
      mode: 'add',
      moduleTypes: this.moduleTypes // Pass module types to dialog
    };

    const dialogRef = this.dialog.open(AddStatusConditionsComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.refresh();
      }
    });
  }

  /**
   * View Status Condition Details
   */
  viewStatusCondition(data: StatusCondition): void {
    this.router.navigate([`/admin/configurations/status-conditions/view-status-condition`], {
      state: {
        function_type: "VIEW",
        data
      }
    });
  }

  /**
   * Edit Status Condition
   */
  editStatusCondition(data: StatusCondition): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '95vw';
    dialogConfig.maxWidth = '1200px';
    dialogConfig.maxHeight = '90vh';
    dialogConfig.panelClass = 'status-condition-dialog';
    dialogConfig.data = {
      mode: 'edit',
      statusCondition: data,
      moduleTypes: this.moduleTypes // Pass module types to dialog
    };

    const dialogRef = this.dialog.open(AddStatusConditionsComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.notificationService.alertSuccess('Status Condition updated successfully');
        this.refresh();
      }
    });
  }

  /**
   * Delete Status Condition
   */
  deleteStatusCondition(data: StatusCondition): void {
    if (confirm(`Are you sure you want to delete Status Condition "${data.statusName}"?`)) {
      this.reconService.softDeleteStatusCondition(data.id).subscribe({
        next: (response) => {
          this.notificationService.alertSuccess('Status Condition deleted successfully');
          this.refresh();
        },
        error: (err) => {
          const errorMsg = err.error?.message || 'Failed to delete Status Condition';
          this.notificationService.alertError(errorMsg);
        }
      });
    }
  }

  /**
   * Apply filter to table
   */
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

  /**
   * Handle page change
   */
  onPageChange(event: any): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadStatusConditions();
  }

  /**
   * Handle sort change
   */
  onSortChange(event: any): void {
    this.sortField = event.active;
    this.sortDirection = event.direction;
    this.loadStatusConditions();
  }

  /**
   * Get carried forward badge class
   */
  getCarriedForwardClass(isCarriedForward: boolean): string {
    return isCarriedForward ? 'badge-success' : 'badge-warning';
  }

  /**
   * Get carried forward text
   */
  getCarriedForwardText(isCarriedForward: boolean): string {
    return isCarriedForward ? 'Yes' : 'No';
  }

  /**
   * Get priority badge class
   */
  getPriorityClass(priority: number): string {
    if (priority <= 3) return 'badge-danger';
    if (priority <= 6) return 'badge-warning';
    return 'badge-info';
  }

  /**
   * Initialize paginator after data is loaded
   */
  initializePaginator(): void {
    if (this.paginator) {
      this.paginator.page.subscribe((event: any) => {
        this.onPageChange(event);
      });
    }
  }
}