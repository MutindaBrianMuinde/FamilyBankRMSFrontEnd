import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, ViewChild, AfterViewInit } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatMenuTrigger } from "@angular/material/menu";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { ActivatedRoute, Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../services/configshandler.service";
import { AddGlMaintenanceComponent } from "./add-gl-maintenance/add-gl-maintenance.component";
import { MakerCheckerComponent } from "src/app/shared/components/maker-checker/maker-checker.component";

interface GLAccount {
  id?: number;
  glName: string;
  glNumber: string;
  statementAccountNumber: string;
  subsidiaryId: number;
  subsidiaryName: string;
  currencyId: number;
  currencyName: string;
  currencyCode: string;
  moduleTypeId: number;
  moduleTypeName: string;
  processType: "SETTLEMENT" | "RECONCILIATION";
  varianceCheck: boolean;
  autoPosting: boolean;
  postingFile: boolean;
  tolerance: number;
  accessFee: number;
  reconType: string;
  status: boolean;
}

@Component({
  standalone: false,
  selector: "app-gl-maintenance",
  templateUrl: "./gl-maintenance.component.html",
  styleUrls: ["./gl-maintenance.component.scss"],
})
export class GlMaintenanceComponent implements OnInit, AfterViewInit {
  columns = [
    { label: "ID", field: "id" },
    { label: "GL Name", field: "glName" },
    { label: "GL Number", field: "glNumber" },
    { label: "Statement Account Number", field: "statementAccountNumber" },
    { label: "Currency", field: "currencyName", extraField: "currencyCode" },
    { label: "Module Type", field: "moduleTypeName" },
    { label: "Status", field: "status" },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: GLAccount) => this.openGLDialog("VIEW", row),
    },
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: GLAccount) => this.openGLDialog("UPDATE", row),
    },
    {
      label: "Deactivate",
      icon: "lock",
      show: (row: any) => row.status === true,
      onClick: (row: GLAccount) =>
        this.openMakerCheckerDialog(row, "DEACTIVATE"),
    },
    {
      label: "Activate",
      icon: "check_circle",
      show: (row: any) => row.status === false,
      onClick: (row: GLAccount) => this.openMakerCheckerDialog(row, "ACTIVATE"),
    },
  ];

  dataSource: MatTableDataSource<GLAccount>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  contextMenu: MatMenuTrigger;
  contextMenuPosition = { x: "0px", y: "0px" };
  selection = new SelectionModel<GLAccount>(true, []);

  data: any;
  error: any;
  isLoading: boolean = true;
  glAccounts: GLAccount[] = [];

  // Pagination
  currentPage: number = 0;
  pageSize: number = 10;
  sortField: string = "glName";
  sortDirection: string = "asc";
  totalElements: number = 0;

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private route: ActivatedRoute,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService
  ) {
    // Initialize dataSource in constructor to prevent undefined errors
    this.dataSource = new MatTableDataSource<GLAccount>([]);
  }

  ngOnInit(): void {
    this.loadGLAccounts();
  }

  ngAfterViewInit(): void {
    // Set paginator and sort after view initialization
    if (this.dataSource) {
      setTimeout(() => {
        this.dataSource.paginator = this.paginator;
        this.dataSource.sort = this.sort;
      });
    }
  }

  loadGLAccounts(): void {
    this.isLoading = true;

    this.configService.getAllGLAccounts().subscribe({
      next: (res) => {
        // Handle paginated response
        this.glAccounts = res.result?.data || res;
        this.totalElements = res.totalElements || this.glAccounts.length;

        // Update dataSource with new data instead of recreating it
        this.dataSource.data = this.glAccounts;

        // Re-set paginator and sort after data update
        setTimeout(() => {
          if (this.paginator) {
            this.dataSource.paginator = this.paginator;
          }
          if (this.sort) {
            this.dataSource.sort = this.sort;
          }
        });

        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error fetching GL accounts:", err);
        this.isLoading = false;
        const errorMsg =
          err.error?.message || err.message || "Failed to load GL accounts";
        this.notificationService.alertError(errorMsg);
      },
    });
  }

  refresh(): void {
    this.loadGLAccounts();
  }

  openGLDialog(
    actionType: "ADD" | "UPDATE" | "VIEW" | "ACTIVATE" | "DEACTIVATE",
    data?: GLAccount
  ) {
    const dialogRef = this.dialog.open(AddGlMaintenanceComponent, {
      width: "95vw",
      maxWidth: "1000px",
      maxHeight: "90vh",
      autoFocus: true,
      panelClass: "gl-maintenance-dialog",
      data: { actionType, data },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result === "success") this.refresh();
    });
  }

  addGLAccount(): void {
    this.router.navigate(["/admin/configurations/gl-maintenance/add"]);
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;

    // Safe check for dataSource
    if (!this.dataSource) {
      return;
    }

    this.dataSource.filter = filterValue.trim().toLowerCase();

    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  onPageChange(event: any): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadGLAccounts();
  }

  onSortChange(event: any): void {
    this.sortField = event.active;
    this.sortDirection = event.direction;
    this.loadGLAccounts();
  }

  exportToExcel(): void {
    this.notificationService.alertInfo("Exporting to Excel...");

    this.configService.downloadGLAccountTemplate().subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `GL_Accounts_Export_${new Date().getTime()}.xlsx`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.notificationService.alertSuccess("Export completed successfully");
      },
      error: (err) => {
        const errorMsg = err.error?.message || "Failed to export data";
        this.notificationService.alertError(errorMsg);
      },
    });
  }

  getStatusClass(status: boolean): string {
    return status ? "badge-success" : "badge-danger";
  }

  getStatusText(status: boolean): string {
    return status ? "Active" : "Inactive";
  }

  getProcessTypeClass(processType: string): string {
    return processType === "SETTLEMENT" ? "badge-primary" : "badge-info";
  }

  openMakerCheckerDialog(
    row: GLAccount,
    actionType: "ACTIVATE" | "DEACTIVATE"
  ) {
    const actionLabel =
      actionType === "ACTIVATE"
        ? "Activate GL Account"
        : "Deactivate GL Account";
    const dialogRef = this.dialog.open(MakerCheckerComponent, {
      disableClose: true,
      width: "900px",
      maxWidth: "90vw",
      panelClass: "app-maker-checker-dialog",
      data: {
        title: actionLabel,
        subtitle: "Review details before confirming action",
        glName: row.glName,
        glNumber: row.glNumber,
        statementAccountNumber: row.statementAccountNumber,
        moduleTypeName: row.moduleTypeName,
        currencyName: row.currencyName,
        status: row.status,
        actions: [
          {
            label: "Approve",
            type: "primary",
            // handler: () => this.processGLStatus(row, actionType),
          },
          { label: "Reject", type: "danger", handler: () => dialogRef.close() },
          {
            label: "Cancel",
            type: "secondary",
            handler: () => dialogRef.close(),
          },
        ],
        contentTemplate: undefined, // optional: can inject detailed template if needed
      },
    });

    dialogRef.afterClosed().subscribe(() => {
      this.refresh(); // reload data after action
    });
  }

  // processGLStatus(row: GLAccount, actionType: "ACTIVATE" | "DEACTIVATE") {
  //   const newStatus = actionType === "ACTIVATE";
  //   this.configService.updateGLStatus(row.id!, newStatus).subscribe({
  //     next: () => {
  //       this.notificationService.alertSuccess(
  //         `GL Account "${row.glName}" ${
  //           newStatus ? "activated" : "deactivated"
  //         } successfully`
  //       );
  //       this.refresh();
  //     },
  //     error: (err) => {
  //       const errorMsg = err.error?.message || "Failed to update GL status";
  //       this.notificationService.alertError(errorMsg);
  //     },
  //   });
  // }
}
