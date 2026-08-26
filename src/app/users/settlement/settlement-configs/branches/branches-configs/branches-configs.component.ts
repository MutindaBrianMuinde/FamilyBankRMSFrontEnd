import { SelectionModel } from "@angular/cdk/collections";
import { Subject, Observable, EMPTY } from "rxjs";
import { debounceTime, distinctUntilChanged, switchMap } from "rxjs/operators";
import {
  Component,
  OnInit,
  ViewChild,
  AfterViewInit,
  Input,
  OnDestroy,
} from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { MakerCheckerComponent } from "src/app/shared/components/maker-checker/maker-checker.component";
import { SettlementService } from "../../../services/settlement-service";
import { PermissionsReference } from "src/app/data/types/permissions-reference";

interface Branch {
  id?: number;
  name: string;
  branchCode: string;
  legacyCode?: string;
  type: string;
  currency?: string;
  subsidiaryId: number;
  subsidiaryName?: string;
  moduleTypeId: number;
  moduleTypeName?: string;
  isSpecialRate: "Y" | "N";
  specialRateCode?: string;
  isHeadOffice?: boolean;
  commissionAccount?: string;
  settlementAccount?: string;
  fxgainAccount?: string;
  sharedAccount?: string;
  status: string;
  approvalStatus: string;
  createdBy?: string;
  verifiedBy?: string;
  reason?: string;
  index?: number;
}

export interface TableColumn {
  label: string;
  field: string;
  type?: "badge" | "date";
  extraField?: string;
  width?: string;
  maxChars?: number;
  formatter?: (row: any) => string;
}

@Component({
  selector: "app-branches-configs",
  standalone: false,
  templateUrl: "./branches-configs.component.html",
  styleUrl: "./branches-configs.component.sass",
})
export class BranchesConfigsComponent
  implements OnInit, AfterViewInit, OnDestroy
{
  protected readonly PermissionsReference = PermissionsReference;

  @Input() columns: TableColumn[] = [];

  private searchSubject = new Subject<string>();
  activeActions: any[] = [];

  baseColumns = [
    { label: "#", field: "index", width: "5ch" },
    { label: "Branch Name", field: "name", width: "15ch" },
    { label: "Branch Code", field: "branchCode", width: "12ch" },
    { label: "Legacy Code", field: "legacyCode", width: "12ch" },
    { label: "Type", field: "type", width: "10ch" },
    {
      label: "Head Office",
      field: "isHeadOffice",
      width: "10ch",
      formatter: (row: any) => (row.isHeadOffice ? "Yes" : "No"),
    },
    { label: "Subsidiary", field: "subsidiaryName", width: "12ch" },
    { label: "Module Type", field: "moduleTypeName", width: "12ch" },
  ];

  requestedByColumn = {
    label: "Requested By",
    field: "createdBy",
    width: "12ch",
  };
  approvedByColumn = {
    label: "Approved By",
    field: "verifiedBy",
    width: "12ch",
  };
  rejectionReasonColumn = {
    label: "Rejection Reason",
    field: "reason",
    width: "20ch",
  };
  statusColumn = {
    label: "Status",
    field: "status",
    type: "badge",
    width: "12ch",
  };

  getActiveActions() {
    return [
      {
        label: "View",
        icon: "visibility",
        permission: this.PermissionsReference.VIEW_BRANCH_CONFIG,
        onClick: (row: any) => this.onView(row),
      },
      {
        label: "Edit",
        icon: "edit",
        permission: this.PermissionsReference.EDIT_BRANCH_CONFIG,
        onClick: (row: Branch) =>
          this.router.navigate(
            ["/admin/configurations/settlement/branches/edit", row.id],
            { state: { branch: row } },
          ),
      },
    ];
  }

  getPendingActions() {
    return [
      ...this.getActiveActions(),
      {
        label: "Approve",
        icon: "check_circle",
        permission: this.PermissionsReference.APPROVE_BRANCH_CONFIG,
        onClick: (row: Branch) => this.openMakerCheckerDialog(row, "APPROVE"),
      },
      {
        label: "Reject",
        icon: "cancel",
        permission: this.PermissionsReference.APPROVE_BRANCH_CONFIG,
        onClick: (row: Branch) => this.openMakerCheckerDialog(row, "REJECT"),
      },
    ];
  }

  filteredBranches: Branch[] = [];
  approvedBranches: Branch[] = [];
  pendingBranches: Branch[] = [];
  rejectedBranches: Branch[] = [];

  selectedApprovalStatus: "VERIFIED" | "PENDING" | "REJECTED" = "VERIFIED"; // ← default to VERIFIED

  approvalStatusOptions = [
    { id: "VERIFIED", name: "VERIFIED" },
    { id: "PENDING", name: "PENDING" },
    { id: "REJECTED", name: "REJECTED" },
  ];

  statusCards = [
    {
      key: "VERIFIED",
      title: "Approved Branches",
      count: () => this.approvedTotal,
      icon: "approved.svg",
    },
    {
      key: "PENDING",
      title: "Pending Approval",
      count: () => this.pendingTotal,
      icon: "pending.svg",
    },
    {
      key: "REJECTED",
      title: "Rejected Branches",
      count: () => this.rejectedTotal,
      icon: "rejected.svg",
    },
  ];

  dataSource: MatTableDataSource<Branch> = new MatTableDataSource<Branch>([]);
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  selection = new SelectionModel<Branch>(true, []);
  isLoading = true;

  currentPage = 0;
  pageSize = 10;
  sortField = "id";
  sortBy = "id";
  direction = "desc";
  totalElements = 0;

  // Add these properties
  approvedTotal = 0;
  pendingTotal = 0;
  rejectedTotal = 0;

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private settlementService: SettlementService,
    private snackbar: NotificationToastService,
  ) {}

  ngOnInit(): void {
    this.loadAllBranches();
    this.onSearchBranches();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  // branches-configs.component.ts

  loadAllBranches(): void {
    this.isLoading = true;

    // 1. Always fetch counts for all three statuses (for the KPI cards)
    //    Use page 0, size 1 — we only need totalElements, not the data
    this.settlementService
      .getBranchesByApprovalStatusCombined(
        "VERIFIED",
        0,
        1,
        this.sortField,
        this.direction,
      )
      .subscribe((res) => {
        this.approvedTotal =
          res?.result?.totalItems ?? res?.result?.totalElements ?? 0;
      });

    this.settlementService
      .getBranchesByApprovalStatusCombined(
        "PENDING",
        0,
        1,
        this.sortField,
        this.direction,
      )
      .subscribe((res) => {
        this.pendingTotal =
          res?.result?.totalItems ?? res?.result?.totalElements ?? 0;
      });

    this.settlementService
      .getBranchesByApprovalStatusCombined(
        "REJECTED",
        0,
        1,
        this.sortField,
        this.direction,
      )
      .subscribe((res) => {
        this.rejectedTotal =
          res?.result?.totalItems ?? res?.result?.totalElements ?? 0;
      });

    // 2. Fetch ONLY the active status with real pagination
    this.settlementService
      .getBranchesByApprovalStatusCombined(
        this.selectedApprovalStatus,
        this.currentPage,
        this.pageSize,
        this.sortField,
        this.direction,
      )
      .subscribe({
        next: (res) => {
          const data = this.mapWithIndex(res?.result?.data || res || []);
          const total =
            res?.result?.totalItems ??
            res?.result?.totalElements ??
            data.length;

          // Update only the active bucket
          switch (this.selectedApprovalStatus) {
            case "VERIFIED":
              this.approvedBranches = data;
              this.approvedTotal = total;
              break;
            case "PENDING":
              this.pendingBranches = data;
              this.pendingTotal = total;
              break;
            case "REJECTED":
              this.rejectedBranches = data;
              this.rejectedTotal = total;
              break;
          }

          this.totalElements = total;
          this.filteredBranches = data; // ← only the current page's rows
          this.updateColumnsForStatus(this.selectedApprovalStatus);
          this.activeActions =
            this.selectedApprovalStatus === "PENDING"
              ? this.getPendingActions()
              : this.getActiveActions();

          this.isLoading = false;
        },
        error: (err) => {
          this.snackbar.alertError(
            err.error?.message || "Failed to load branches",
          );
          this.isLoading = false;
        },
      });
  }

  private mapWithIndex(data: any[]): Branch[] {
    return data.map((item, index) => ({
      ...item,
      index: index + 1,
      approvalStatus: item.approvalStatus ?? item.status, // ← derive approvalStatus from status if missing
    }));
  }

  onSearchBranches(searchTerm?: string): void {
    if (searchTerm !== undefined) {
      this.searchSubject.next(searchTerm);
      return;
    }

    this.searchSubject
      .pipe(
        debounceTime(400),
        distinctUntilChanged(),
        switchMap((term) => {
          this.isLoading = true;
          this.currentPage = 0;

          if (!term?.trim()) {
            this.loadAllBranches();
            return EMPTY;
          }

          return this.settlementService.getAllBranches(
            this.currentPage,
            this.pageSize,
            this.sortBy,
            this.direction,
            { searchValue: term.trim(), status: this.selectedApprovalStatus },
          );
        }),
      )
      .subscribe({
        next: (result: any) => {
          const data = this.mapWithIndex(result?.result?.data || []);
          const total =
            result?.result?.totalItems ??
            result?.result?.totalElements ??
            data.length;
          this.filteredBranches = data;
          this.totalElements = total;
          this.updateColumnsForStatus(this.selectedApprovalStatus);
          this.activeActions =
            this.selectedApprovalStatus === "PENDING"
              ? this.getPendingActions()
              : this.getActiveActions();
          this.isLoading = false;
        },
        error: (err) => {
          this.snackbar.alertError(err.error?.message || "Search failed");
          this.isLoading = false;
        },
      });
  }

  onStatusCardClick(status: "VERIFIED" | "PENDING" | "REJECTED"): void {
    // ← fixed type
    this.onApprovalStatusFilterChange(status);
  }

  onApprovalStatusFilterChange(statusId: string): void {
    this.selectedApprovalStatus = statusId as
      | "VERIFIED"
      | "PENDING"
      | "REJECTED";
    this.currentPage = 0;
    this.loadAllBranches(); // this already handles columns, filteredBranches, totalElements, and activeActions internally
  }

  updateColumnsForStatus(status: "VERIFIED" | "PENDING" | "REJECTED"): void {
    switch (status) {
      case "VERIFIED":
        this.columns = [
          ...this.baseColumns,
          this.requestedByColumn,
          this.approvedByColumn,
          this.statusColumn,
        ];
        break;
      case "PENDING":
        this.columns = [
          ...this.baseColumns,
          this.requestedByColumn,
          this.statusColumn,
        ];
        break;
      case "REJECTED":
        this.columns = [
          ...this.baseColumns,
          this.requestedByColumn,
          this.approvedByColumn,
          this.rejectionReasonColumn,
          this.statusColumn,
        ];
        break;
      default:
        this.columns = [
          ...this.baseColumns,
          this.requestedByColumn,
          this.approvedByColumn,
          this.statusColumn,
        ];
        break;
    }
  }

  updateFilteredBranches(): void {
    this.onApprovalStatusFilterChange(
      this.selectedApprovalStatus || "VERIFIED",
    );
  }

  addBranch(): void {
    this.router.navigate([
      "/admin/configurations/settlement/branches/configure",
    ]);
  }

  onView(row: Branch): void {
    this.router.navigate(
      ["/admin/configurations/settlement/branches/view", row.id],
      { state: { branch: row } },
    );
  }

  pageChangeEvent(event: { pageNumber: number; pageSize: number }): void {
    this.currentPage = event.pageNumber;
    this.pageSize = event.pageSize;
    this.loadAllBranches();
  }

  onSortChange(event: any): void {
    this.sortField = event.active;
    this.direction = event.direction;
    this.loadAllBranches();
  }

  openMakerCheckerDialog(row: Branch, actionType: "APPROVE" | "REJECT"): void {
    const dialogRef = this.dialog.open(MakerCheckerComponent, {
      disableClose: true,
      width: "1000px",
      maxWidth: "90vw",
      panelClass: "app-maker-checker-dialog",
      data: {
        title: actionType === "APPROVE" ? "Approve Branch" : "Reject Branch",
        subtitle: "Review details before confirming action",
        status: row.status,
        preSelectedAction: actionType === "APPROVE" ? "VERIFIED" : "REJECTED",
        fields: [
          { label: "Branch Name", value: row.name },
          { label: "Branch Code", value: row.branchCode },
          { label: "Type", value: row.type },
          { label: "Module Type", value: row.moduleTypeName },
          { label: "Subsidiary", value: row.subsidiaryName },
        ],
        onConfirm: (decision: "VERIFIED" | "REJECT", reason?: string) => {
          const action: "VERIFIED" | "REJECTED" =
            decision === "VERIFIED" ? "VERIFIED" : "REJECTED";

          this.settlementService
            .verifyBranch(row.id!, action, reason?.trim())
            .subscribe({
              next: () => {
                this.snackbar.alertSuccess(
                  `Branch "${row.name}" ${action === "VERIFIED" ? "approved" : "rejected"} successfully`,
                );
                this.selectedApprovalStatus =
                  action === "VERIFIED" ? "VERIFIED" : "REJECTED";
                this.loadAllBranches();
                dialogRef.close();
              },
              error: (err) => {
                this.snackbar.alertError(
                  err.error?.message ||
                    `Failed to ${action.toLowerCase()} branch`,
                );
              },
            });
        },
      },
    });
  }
}
