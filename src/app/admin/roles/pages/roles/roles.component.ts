import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, ViewChild } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatMenuTrigger } from "@angular/material/menu";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { RoleService } from "../../data/services/role.service";
import { UserError } from "../../../../shared/data/error";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { NotificationToastService as NotificationService } from "src/app/data/services/notification-toast.service";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { Observable, takeUntil } from "rxjs";
import { MakerCheckerComponent } from "src/app/shared/components/maker-checker/maker-checker.component";
import { UserService } from "src/app/data/services/user.service";
import { error } from "console";

interface analyticsCount {
  countEntityType: string,
  totalCount: number,
  activeCount: number,
  inactiveCount: number,
  deletedCount: number,
  dateOfCount: any,
  approvedCount: number,
  rejectedCount: number,
  pendingUpdateCount: number,
  pendingOnboardingCount: number,
}

@Component({
  selector: "app-roles",
  templateUrl: "./roles.component.html",
  styleUrls: ["./roles.component.sass"],
  standalone: false,
})
export class RolesComponent implements OnInit {
  protected readonly PermissionsReference = PermissionsReference;
  Roles: any[] = [];
  isLoading = true;
  dataSource: MatTableDataSource<any>;

  @ViewChild(MatPaginator) paginator: MatPaginator;
  @ViewChild(MatSort) sort: MatSort;

  columns = [
    { label: "#", field: "index" },
    { label: "Name", field: "name" },
    { label: "Created Date", field: "creationDate", type: "date" },
    { label: "Status", field: "status", type: "badge" },
  ];
  isRowPending(approvalStatus: string): boolean {
    return approvalStatus?.toLowerCase().includes("pending");
  }
  actions = [
    {
      label: "View",
      icon: "visibility",
      permission: this.PermissionsReference.VIEW_ROLE,
      onClick: (row: any) => this.viewRoleCall(row),
    },
    {
      label: "Edit",
      icon: "edit",
      permission: this.PermissionsReference.EDIT_ROLE,
      onClick: (row: any) => this.editRoleCall(row),
      show: (row: any) => (row.approvalStatus !== 'PENDING_ONBOARDING_APPROVAL')
    },
    {
      label: "Delete",
      icon: "delete",
      permission: this.PermissionsReference.DELETE_ROLE,
      // show: (row: any) => row.status === 1,
      onClick: (row: any) => this.deleteRoleCall(row),
    },
  ];

  approvalActions: any[] = [

    //Approve Role
    {
      label: 'Approve',
      icon: 'check_circle',
      permission: this.PermissionsReference.APPROVE_ROLE,
      onClick: (row: any) => this.openMakerCheckerDialog(row, "APPROVE"),
      show: (row: any) => this.isRowPending(row?.approvalStatus)
    },

    //Reject Role
    {
      label: 'Reject',
      icon: 'cancel',
      permission: this.PermissionsReference.APPROVE_ROLE,
      onClick: (row: any) => this.openMakerCheckerDialog(row, "REJECT"),
      show: (row: any) => this.isRowPending(row?.approvalStatus)
    },]

  //Pagination
  pageSize = 10;
  totalDataCount = 0;
  pageNumber: number = 0;

  //Stats
  roleAnalytics: analyticsCount = this.getZeroAnalytics();
  totalRoles: number = 0;
  activeRoles: number = 0;
  lockedRoles: number = 0;
  selectedRoleCard: 'TOTAL' | 'ACTIVE' | 'INACTIVE' = 'TOTAL';
  roleStatus: 'ACTIVE' | 'INACTIVE' | null = null;
  approvalStatus: 'APPROVED' | 'PENDING_UPDATE_APPROVAL' | 'PENDING_DELETE_APPROVAL' | 'PENDING_ONBOARDING_APPROVAL' | null = null;

  statusCards = [
    {
      key: 'TOTAL',
      title: 'Total Roles',
      count: () => this.roleAnalytics.totalCount,
      icon: 'accounts_icon.svg'
    },
    {
      key: 'ACTIVE',
      title: 'Active Roles',
      count: () => this.roleAnalytics.activeCount,
      icon: 'active_icon.svg'
    },
    {
      key: 'INACTIVE',
      title: 'Inactive Roles',
      count: () => this.roleAnalytics.inactiveCount,
      icon: 'locked_icon.svg'
    }
  ];


  approvalStatusFilters: { label: string, value: any }[] = [
    { label: 'Approved', value: 'APPROVED' },
    { label: 'Pending Creation Approval', value: 'PENDING_ONBOARDING_APPROVAL' },
    { label: 'Pending Update Approval', value: 'PENDING_UPDATE_APPROVAL' },
    { label: 'Pending Deletion Approval', value: 'PENDING_DELETE_APPROVAL' },
  ]

  constructor(
    private router: Router,
    private roleService: RoleService,
    private userService: UserService,
    private snackbar: NotificationToastService,
    private dialog: MatDialog,
    private notificationService: NotificationService,
  ) { }

  ngOnInit(): void {
    this.fetchAnalytics()
    this.fetchRoles();
  }

  fetchAnalytics() {
    this.isLoading = true
    const params = { countEntityType: 'ROLE' }
    this.roleService.getAnalytics(params).subscribe(
      (response) => {
        this.isLoading = false
        this.roleAnalytics = response?.result
      },
      (error) => {
        this.isLoading = false
      }
    )
  }

  getZeroAnalytics(): analyticsCount {
    return {
      countEntityType: 'ROLE',
      totalCount: 0,
      activeCount: 0,
      inactiveCount: 0,
      deletedCount: 0,
      dateOfCount: null,
      approvedCount: 0,
      rejectedCount: 0,
      pendingUpdateCount: 0,
      pendingOnboardingCount: 0,
    };
  }

  onHeaderButton(id: string) {
    switch (id) {
      case "refresh":
        this.refresh();
        break;

      case "create":
        this.addRoleCall();
        break;
    }
  }

  refresh() {
    this.getRoles();
  }

  fetchRoles() {
    if (this.approvalStatus === ('PENDING_UPDATE_APPROVAL')) {
      this.getPendingRoles();
    } else {
      this.getRoles();
    }
  }

  getRoles(searchTerm: string = "") {
    const params = {
      pageNumber: this.pageNumber,
      pageSize: this.pageSize,
    }
    if (searchTerm) params['searchTerm'] = searchTerm;
    if (this.roleStatus) params['status'] = this.roleStatus === 'ACTIVE' ? 1 : 0;
    if (this.approvalStatus) params['approvalStatus'] = this.approvalStatus;

    this.roleService.getAllRoles(params, true).subscribe(
      (res) => {
        this.Roles = res?.roles?.content || [];
        if (!!this.Roles) {
          this.isLoading = false;
          this.totalDataCount = res?.roles?.totalElements || 0;
          this.dataSource = new MatTableDataSource<any>(this.Roles);
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;
        }
      },
      (err) => {
        throw new UserError(err.message);
      }
    );
  }

  getActionButtons(): any[] {
    if (this.approvalStatus && this.approvalStatus.toLowerCase().includes("pending")) {
      return [...this.approvalActions]
    } else {
      return [...this.actions]
    }
  }


  getPendingRoles(searchTerm?: string) {
    this.isLoading = true;
    const params = {
      pageNumber: this.pageNumber,
      pageSize: this.pageSize,
      updateRecordsType: 'ROLE'
    }
    if (searchTerm) params['searchTerm'] = searchTerm;
    if (this.approvalStatus !== null) params['approvalStatus'] = this.approvalStatus;
    if (this.roleStatus !== null) params['status'] = this.roleStatus;

    this.userService.searchDrafts(params)
      .subscribe({
        next: (res) => {
          this.isLoading = false;
          this.Roles = res?.result?.content || [];
        },
        error: (err) => {
          this.isLoading = false;
          throw err;
        },
      });
  }

  hasAccess: boolean;

  addRoleCall() {
    this.router.navigate(["/admin/roles/add"]);
  }

  viewRoleCall(data: any) {
    this.router.navigate([
      '/admin/roles/view-role',
      data.id
    ]);
  }

  editRoleCall(data) {
    this.router.navigate(['/admin/roles/edit', data.id]);
  }

  deleteRoleCall(data: any) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "820px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,

      data: {
        title: "Delete Role",
        message: `
    Are you sure you want to delete
    "<strong>${data.name}</strong>" role?
    This will delete the configuration from the system. Please ensure you
    no longer need this configuration before proceeding.
  `,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;
      this.roleService.deactivateRole(data.id!).subscribe({
        next: () => {
          this.notificationService.alertSuccess(
            "Role deleted successfully",
          );
          this.refresh();
        },
        error: (err) => {
          this.notificationService.alertError(
            err.error?.message || "Failed to delete Role",
          );
        },
      });
    });
  }

  activateRole(data) {
    if (this.hasAccess) {
      this.router.navigate([`/admin/roles/add`], {
        state: {
          function_type: "ACTIVATE",
          data,
        },
      });
    }
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  updateStatus(row) {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = "500px";
    dialogConfig.data = {
      data: row,
    };
  }


  onRoleCardClick(cardKey: 'TOTAL' | 'ACTIVE' | 'INACTIVE') {
    this.selectedRoleCard = cardKey;

    switch (cardKey) {
      case 'TOTAL':
        this.roleStatus = null
        break;
      case 'ACTIVE':
        this.roleStatus = 'ACTIVE'
        break;
      case 'INACTIVE':
        this.roleStatus = 'INACTIVE'
        break;
    }
    this.fetchRoles();
  }

  openMakerCheckerDialog(row: any, actionType: "APPROVE" | "REJECT") {
    console.log("Opening Maker-Checker Dialog for action:", actionType, "on user:", row);
    const actionLabel = actionType === "APPROVE" ? "Approve Role" : "Reject Role";

    const dialogRef = this.dialog.open(MakerCheckerComponent, {
      disableClose: true,
      width: "1000px",
      maxWidth: "90vw",
      panelClass: "app-maker-checker-dialog",
      data: {
        title: actionLabel,
        subtitle: "Review details before confirming action",
        status: row.status,
        preSelectedAction: actionType,
        fields: [
          { label: "Role Name", value: row?.name },
          { label: "Role Description", value: row?.description },
          { label: "Created On", value: new Date(row?.creationDate).toLocaleString() },
          { label: "Status", value: row?.status === 1 ? 'Active' : 'Inactive' },

        ],

        onConfirm: (decision: 'APPROVED' | 'REJECTED', reason?: string) => {
          let apiCall: Observable<any>;
          const params = {
            entityId: row?.id,
            approvalStatus: actionType === "APPROVE" ? 'APPROVED' : 'REJECTED',
            remarks: reason ?? '',
            updateRecordsType: 'ROLE'
          }

          if (decision === 'REJECTED' && !reason?.trim()) {
            this.snackbar.alertError('Rejection reason is required');
            return;
          }
          apiCall = this.userService.makerCheckerApproval(params);

          apiCall.subscribe({
            next: () => {
              this.fetchRoles()
              dialogRef.close();
            },
            error: (err) => {

            }
          });
        }
      }
    });
  }

  pageChangeEvent(event: { pageNumber: number; pageSize: number }) {
    this.pageNumber = event.pageNumber;
    this.pageSize = event.pageSize;
    this.fetchRoles();
  }

  filterByStatus(filterBy: 'APPROVED' | 'PENDING_UPDATE_APPROVAL' | 'PENDING_DELETE_APPROVAL' | 'PENDING_ONBOARDING_APPROVAL' | null) {
    console.log("Filtering by approval status:", filterBy);
    this.approvalStatus = filterBy;
    console.log("Current filters - Approval Status:", this.approvalStatus, "User Status:", this.roleStatus);
    this.fetchRoles();
    this.fetchAnalytics()
  }
}
