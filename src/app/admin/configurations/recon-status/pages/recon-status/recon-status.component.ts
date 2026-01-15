import { Component, OnInit, ViewChild } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { MatDialog } from "@angular/material/dialog";
import { NotificationService } from "src/app/data/services/notification.service";
import { ReconService } from "../../recon.service";
import {ConfigshandlerService} from "../../../glconfigs/services/configshandler.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { MatSnackBar } from "@angular/material/snack-bar";
import { MatTableDataSource } from "@angular/material/table";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";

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
  id?: number;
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
  isActive?: boolean;
  status?: boolean;
}

interface ModuleType {
  id: number;
  name: string;
}

@Component({
  selector: 'app-recon-status',
  standalone: false,
  templateUrl: './recon-status.component.html',
  styleUrls: ['./recon-status.component.scss']
})
export class ReconStatusComponent implements OnInit {
  statusConditions: StatusCondition[] = [];
  originalData: StatusCondition[] = [];
  moduleTypes: ModuleType[] = [];
  isLoading = true;



    dataSource!: MatTableDataSource<StatusCondition>;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  columns = [
    { label: "Status Name", field: "statusName" },
    {
      label: "Module Type",
      field: "moduleTypeName",
      formatter: (row: StatusCondition) => row.moduleTypeName || "N/A",
    },
    {
      label: "Priority",
      field: "priority",
      formatter: (row: StatusCondition) => ({
        text: row.priority.toString(),
        badgeClass: this.getPriorityClass(row.priority),
      }),
    },
    {
      label: "Carried Forward",
      field: "isCarriedForward",
      formatter: (row: StatusCondition) => ({
        text: row.isCarriedForward ? "Yes" : "No",
        badgeClass: row.isCarriedForward ? "badge-success" : "badge-warning",
      }),
    },
    {
      label: "Conditions Count",
      field: "conditionsCount",
    },
    {
      label: "Status",
      field: "status",
      formatter: (row: StatusCondition) => ({
        text: row.status ? "Active" : "Inactive",
        badgeClass: row.status ? "badge-success" : "badge-warning",
      }),
    },
  ];

  actions = [
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: StatusCondition) => this.editStatusCondition(row),
    },
    {
      label: "View",
      icon: "visibility",
      onClick: (row: StatusCondition) => this.viewStatusCondition(row),
    },
    {
      label: "Delete",
      icon: "delete",
      color: "warn",
      onClick: (row: StatusCondition) => this.deleteStatusCondition(row),
    },
  ];

  tableHeaderButtons = [
    { id: "create", label: "Add Status", icon: "add", variant: "gradient" },
  ];



  page = 0;
  size = 10;
  sortBy = "statusName";
  direction = "asc";

  constructor(
    private dialog: MatDialog,
    private router: Router,
    private route: ActivatedRoute,
    private reconService: ReconService,
     private snackBar: MatSnackBar,
    private configservice: ConfigshandlerService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    // this.loadModuleTypes();
    this.getStatusConditions();
  }

    //  private loadModuleTypes(): void {
    //   this.loadingModuleTypes = true;
    //   this.configService
    //     .getAllModuleTypes(0, 1000, "id", "asc")
    //     .pipe(
    //       finalize(() => (this.loadingModuleTypes = false)),
    //       takeUntil(this.destroy$)
    //     )
    //     .subscribe({
    //       next: (response) => {
    //         const data = response.result?.data || response;
    //         this.moduleTypes = Array.isArray(data)
    //           ? data.map((item: any) => ({
    //               id: item.id,
    //               name: item.name || item.moduleName,
    //             }))
    //           : [];
    //       },
    //       error: (error) => {
    //         console.error("Error loading module types:", error);
    //         this.snackBar.open("Failed to load module types", "Close", {
    //           duration: 2000,
    //         });
    //       },
    //     });
    // }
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
          this.snackBar.open(
            "Failed to load status conditions: " + (err.error?.message || err.message),
            "Close",
            { duration: 5000 }
          );
          this.isLoading = false;
        },
      });
  }


  refresh(): void {
    this.getStatusConditions();
  }

  // refresh(): void {
  //   this.loadStatusConditions();
  // }

  applyFilter(event: Event): void {
    const value = (event.target as HTMLInputElement).value.toLowerCase();
    if (!value) {
      this.statusConditions = [...this.originalData];
      return;
    }
    this.statusConditions = this.originalData.filter((item) =>
      item.statusName?.toLowerCase().includes(value) ||
      item.reason?.toLowerCase().includes(value) ||
      item.moduleTypeName?.toLowerCase().includes(value)
    );
  }

  onHeaderButton(id: string): void {
    if (id === "create") {
      this.addStatusCondition();
    }
  }

  addStatusCondition(): void {
    this.router.navigate(['add'], { relativeTo: this.route });
  }

  viewStatusCondition(data: StatusCondition): void {
    this.router.navigate(['view', data.id], { relativeTo: this.route });
  }

  editStatusCondition(data: StatusCondition): void {
    this.router.navigate(['edit', data.id], { relativeTo: this.route });
  }

  deleteStatusCondition(data: StatusCondition): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "520px",
      maxWidth: "90vw",
      panelClass: "app-confirm-dialog",
      data: {
        title: "Delete Status Condition",
        message: `Are you sure you want to delete "${data.statusName}"? This action cannot be undone.`,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (confirmed) {
        this.reconService.softDeleteStatusCondition(data.id!).subscribe({
          next: () => {
            this.notificationService.alertSuccess(
              "Status Condition deleted successfully"
            );
            this.refresh();
          },
          error: (err) => {
            this.notificationService.alertError(
              err.error?.message || "Failed to delete Status Condition"
            );
          },
        });
      }
    });
  }

  getPriorityClass(priority: number): string {
    if (priority <= 3) return 'badge-danger';
    if (priority <= 6) return 'badge-warning';
    return 'badge-info';
  }
}