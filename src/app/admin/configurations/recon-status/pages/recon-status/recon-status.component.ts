import { Component, OnInit } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { AddStatusConditionsComponent } from "../add-status-conditions/add-status-conditions.component";
import { ReconService } from "../../recon.service";

/* ===================== ENUMS ===================== */

export enum OperationType {
  DATE_COMPARISON = "DATE_COMPARISON",
  NUMERIC_COMPARISON = "NUMERIC_COMPARISON",
  REGEX_PATTERN_MATCH = "REGEX_PATTERN_MATCH",
  TEXT_CONTAINS = "TEXT_CONTAINS",
  TEXT_EQUALS = "TEXT_EQUALS",
  TEXT_NOT_EQUALS = "TEXT_NOT_EQUALS",
  TEXT_PREFIX = "TEXT_PREFIX",
  TEXT_SUFFIX = "TEXT_SUFFIX",
}

export enum ConditionCategory {
  DESTINATION = "DESTINATION",
  DESTINATION_VS_DESTINATION = "DESTINATION_VS_DESTINATION",
  SOURCE = "SOURCE",
  SOURCE_VS_DESTINATION = "SOURCE_VS_DESTINATION",
  SOURCE_VS_SOURCE = "SOURCE_VS_SOURCE",
}

/* ===================== INTERFACES ===================== */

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

/* ===================== COMPONENT ===================== */

@Component({
  selector: "app-recon-status",
  templateUrl: "./recon-status.component.html",
  styleUrls: ["./recon-status.component.scss"],
  standalone: false,
})
export class ReconStatusComponent implements OnInit {
  /* ===================== DATA ===================== */

  statusConditions: StatusCondition[] = [];
  originalData: StatusCondition[] = [];
  isLoading = true;

  /* ===================== TABLE CONFIG ===================== */

  columns = [
    { label: "Status Name", field: "statusName" },
    { label: "Reason", field: "reason" },
    {
      label: "Priority",
      field: "priority",
      formatter: (row: StatusCondition) => ({
        text: row.priority,
        badgeClass: this.getPriorityClass(row.priority),
      }),
    },
    {
      label: "Module Type",
      field: "moduleTypeName",
      formatter: (row: StatusCondition) => row.moduleTypeName || "N/A",
    },
    {
      label: "Carried Forward",
      field: "isCarriedForward",
      formatter: (row: StatusCondition) => ({
        text: this.getCarriedForwardText(row.isCarriedForward),
        badgeClass: this.getCarriedForwardClass(row.isCarriedForward),
      }),
    },
    {
      label: "Conditions",
      field: "conditions",
      formatter: (row: StatusCondition) => row.conditions?.length || 0,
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

  /* ===================== CONSTRUCTOR ===================== */

  constructor(
    private dialog: MatDialog,
    private router: Router,
    private reconService: ReconService,
    private notificationService: NotificationService
  ) {}

  /* ===================== LIFECYCLE ===================== */

  ngOnInit(): void {
    this.loadModuleTypes();
  }

  /* ===================== API ===================== */

  loadStatusConditions(): void {
    this.isLoading = true;

    this.reconService.getAllStatusConditions().subscribe({
      next: (res: any) => {
        this.statusConditions = res.result?.data || res || [];
        this.originalData = [...this.statusConditions];
        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        this.notificationService.alertError(
          err.error?.message || "Failed to load status conditions"
        );
      },
    });
  }

  refresh(): void {
    this.currentPage = 0;
    this.loadModuleTypes(); // Reload module types and then status conditions
  }

  /* ===================== FILTER ===================== */

  applyFilter(event: Event): void {
    const value = (event.target as HTMLInputElement).value.toLowerCase();

    if (!value) {
      this.statusConditions = [...this.originalData];
      return;
    }

    this.statusConditions = this.originalData.filter((item) =>
      item.statusName?.toLowerCase().includes(value) ||
      item.reason?.toLowerCase().includes(value)
    );
  }

  /* ===================== HEADER ACTIONS ===================== */

  onHeaderButton(id: string): void {
    if (id === "create") {
      this.addStatusCondition();
    }
  }

  /* ===================== CRUD ===================== */

  addStatusCondition(): void {
    const dialogRef = this.dialog.open(AddStatusConditionsComponent, {
      width: "95vw",
      maxWidth: "1200px",
      maxHeight: "90vh",
      panelClass: "status-condition-dialog",
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) this.refresh();
    });
  }

  viewStatusCondition(data: StatusCondition): void {
    this.router.navigate(
      ["/admin/configurations/status-conditions/view-status-condition"],
      {
        state: { function_type: "VIEW", data },
      }
    );
  }

  editStatusCondition(data: StatusCondition): void {
    const dialogRef = this.dialog.open(AddStatusConditionsComponent, {
      width: "95vw",
      maxWidth: "1200px",
      maxHeight: "90vh",
      panelClass: "status-condition-dialog",
      data: { mode: "edit", statusCondition: data },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.notificationService.alertSuccess(
          "Status Condition updated successfully"
        );
        this.refresh();
      }
    });
  }

  deleteStatusCondition(data: StatusCondition): void {
    if (!confirm(`Delete "${data.statusName}"?`)) return;

    this.reconService.deleteStatusCondition(data.id).subscribe({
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

  /* ===================== BADGES ===================== */

  getPriorityClass(priority: number): string {
    if (priority <= 3) return "badge-danger";
    if (priority <= 6) return "badge-warning";
    return "badge-info";
  }

  getCarriedForwardClass(value: boolean): string {
    return value ? "badge-success" : "badge-warning";
  }

  getCarriedForwardText(value: boolean): string {
    return value ? "Yes" : "No";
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