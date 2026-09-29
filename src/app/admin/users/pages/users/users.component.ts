import { SelectionModel } from "@angular/cdk/collections";
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnInit,
  ViewChild,
} from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatMenuTrigger } from "@angular/material/menu";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { NavigationExtras, Router } from "@angular/router";
import { Observable, takeUntil } from "rxjs";
import { UserService } from "src/app/data/services/user.service";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { DeleteAccountComponent } from "../delete-account/delete-account.component";
import { AdminUpdateUserPasswordComponent } from "../dialogs/admin-update-user-password/admin-update-user-password.component";
import { LockAccountComponent } from "../lock-account/lock-account.component";
import { ModifyAccountComponent } from "../modify-account/modify-account.component";
import { RestoreAccountComponent } from "../restore-account/restore-account.component";
import { UnlockAccountComponent } from "../unlock-account/unlock-account.component";
import { User } from "../../../../core/models/user";
import { ResetPasswordComponent } from "../reset-password/reset-password.component";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { UpdateRoleComponent } from "../update-role/update-role.component";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { MakerCheckerComponent } from "src/app/shared/components/maker-checker/maker-checker.component";

@Component({
  selector: "app-users",
  templateUrl: "./users.component.html",
  styleUrls: ["./users.component.scss"],
  standalone: false,
})
export class UsersComponent extends BaseComponent implements OnInit {
  protected readonly PermissionsReference = PermissionsReference;
  users: User[] = [];
  dataSource!: MatTableDataSource<any>;
  selection = new SelectionModel<any>(true, []);
  index: number;
  id: number;
  isLoading = true;

  lockedAccounts = 0;
  activeAccounts = 0;
  deletedAccounts = 0;
  totalAccounts = 0;

  //Pagination
  pageNumber: number = 0
  pageSize: number = 10;
  totalElements: number = 0;

  filteredUsers: User[] = [];
  selectedUserCard: 'TOTAL' | 'ACTIVE' | 'LOCKED' = 'TOTAL';

  statusCards = [
    {
      key: 'TOTAL',
      title: 'Total Users',
      count: () => this.totalAccounts,
      icon: 'accounts_icon.svg'
    },
    {
      key: 'ACTIVE',
      title: 'Active Users',
      count: () => this.activeAccounts,
      icon: 'active_icon.svg'
    },
    {
      key: 'LOCKED',
      title: 'Locked Users',
      count: () => this.lockedAccounts,
      icon: 'locked_icon.svg'
    }
  ];

  approvalStatusFilters: { label: string, value: any }[] = [
    { label: 'Approved', value: 'APPROVED' },
    { label: 'Pending Onboarding Approval', value: 'PENDING_ONBOARDING_APPROVAL' },
    { label: 'Pending Update Approval', value: 'PENDING_UPDATE_APPROVAL' },
    { label: 'Pending Deletion Approval', value: 'PENDING_DELETE_APPROVAL' },

  ]

  constructor(
    private userService: UserService,
    public dialog: MatDialog,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private snackbar: NotificationToastService
  ) {
    super();
  }

  @ViewChild(MatPaginator, { static: true }) paginator: MatPaginator;
  @ViewChild(MatSort, { static: true }) sort: MatSort;
  @ViewChild("filter", { static: true }) filter: ElementRef;
  @ViewChild(MatMenuTrigger)
  contextMenu: MatMenuTrigger;
  contextMenuPosition = { x: "0px", y: "0px" };

  columns = [
    { label: "#", field: "index" },
    { label: "User", field: "user", width: "20ch" },
    { label: "Email", field: "email", },
    { label: "Role", field: "roleName" },
    { label: "Status", field: "status", type: "badge" },
  ];

  isRowPending(approvalStatus: string): boolean {
    return approvalStatus?.toLowerCase().includes("pending");
  }

  actions = [
    {
      label: "View",
      icon: "visibility",
      permission: this.PermissionsReference.VIEW_USER,
      onClick: (row: User) => this.detailsCall(row),
    },
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: User) => this.EditUser(row),
      show: (row: any) => (row.approvalStatus !== 'PENDING_ONBOARDING_APPROVAL')
    },
    {
      label: "Lock",
      icon: "lock",
      permission: this.PermissionsReference.LOCK_USER,
      onClick: (row: User) => this.lockAccountCall(row),
      show: (row: User) => this.getNormalizedStatus(row) === "active",
    },
    {
      label: "Unlock",
      icon: "lock_open",
      permission: this.PermissionsReference.LOCK_USER,
      onClick: (row: User) => this.unLockAccountCall(row),
      show: (row: User) => this.getNormalizedStatus(row) === "locked",
    },
    {
      label: "Reset Password",
      icon: "vpn_key",
      permission: this.PermissionsReference.FORCE_RESET_USER_PASSWORD,
      onClick: (row: User) => this.resetPassword(row),
    },
    {
      label: "Kill Session",
      icon: "logout",
      permission: this.PermissionsReference.KILL_USER_SESSION,
      onClick: (row: User) => this.killSession(row),
      show: (row: User) => this.getNormalizedStatus(row) === "active"
    },
  ];

  approvalActions = [
    {
      label: 'Approve',
      icon: 'check_circle',
      // permission: this.PermissionsReference.APPROVE_USER,
      onClick: (row: User) => this.openMakerCheckerDialog(row, "APPROVE"),
      show: (row: User) => this.isRowPending(row.approvalStatus)
    },
    {
      label: 'Reject',
      icon: 'cancel',
      // permission: this.PermissionsReference.APPROVE_USER,
      onClick: (row: User) => this.openMakerCheckerDialog(row, "REJECT"),
      show: (row: User) => this.isRowPending(row.approvalStatus)
    },
  ]

  ngOnInit(): void {
    this.getAllUsers();
    this.getUserAnalytics();
  }

  onUserCardClick(cardKey: 'TOTAL' | 'ACTIVE' | 'LOCKED') {
    this.selectedUserCard = cardKey;

    switch (cardKey) {
      case 'TOTAL':
        this.userStatus = null
        break;
      case 'ACTIVE':
        this.userStatus = 'Active'
        break;
      case 'LOCKED':
        this.userStatus = 'Locked'
        break;
    }
    this.fetchUsers();
  }

  private getNormalizedStatus(row: User): string {
    return (row?.status ?? "").trim().toLowerCase();
  }

  refresh() {
    this.fetchUsers();
    this.getUserAnalytics();
  }

  // Decide which fetch method to call based on the selected approval status filter
  fetchUsers() {
    if (this.approvalStatus === ('PENDING_UPDATE_APPROVAL')) {
      this.getPendingUsers();
    } else {
      this.getAllUsers();
    }
  }

  //Get Users From the User's Table
  getAllUsers(searchTerm?: string) {
    this.isLoading = true;
    const params = {
      pageNumber: this.pageNumber,
      pageSize: this.pageSize,
    }
    if (searchTerm) params['searchTerm'] = searchTerm;
    if (this.approvalStatus !== null) params['approvalStatus'] = this.approvalStatus;
    if (this.userStatus !== null) params['status'] = this.userStatus;
    console.log("Fetching Pending users with params:", params);
    this.userService.fetchAllUserAccounts(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          this.isLoading = false;
          this.totalElements = res?.users?.totalElements;
          const Users = res?.users?.content || []
          this.users = Users.map((user: any, index: number) => ({
            ...user,
            index: index + 1,
            user: `${user.firstName} ${user.lastName}`,
            roleName: user?.roles?.name
          }))
          console.log("Fetched users:", this.users);

          this.filteredUsers = [...this.users];

          // ✅ Always have a baseline
          this.computeCountsFromUsers(this.users);

          // ✅ Then try to override with analytics
          this.getUserAnalytics();

        },
        error: (err) => {
          this.isLoading = false;
          throw err;
        },
      });
  }

  //Fetch Users from the Draft Table
  //Only When 'PENDING' Filter is Selected
  getPendingUsers(searchTerm?: string) {
    this.isLoading = true;
    const params = {
      pageNumber: this.pageNumber,
      pageSize: this.pageSize,
      updateRecordsType: 'USER'
    }
    if (searchTerm) params['searchTerm'] = searchTerm;
    if (this.approvalStatus !== null) params['approvalStatus'] = this.approvalStatus;
    if (this.userStatus !== null) params['status'] = this.userStatus;

    this.userService.searchDrafts(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          this.isLoading = false;
          this.totalElements = res?.result?.totalElements;
          this.users = res.result.content?.map((user: any, index: number) => ({
            ...user,
            index: index + 1,
            user: `${user.firstName} ${user.lastName}`,
            roleName: user?.roleConfig?.name
          }));

          this.filteredUsers = [...this.users];

          // ✅ Always have a baseline
          this.computeCountsFromUsers(this.users);

          // ✅ Then try to override with analytics
          this.getUserAnalytics();

        },
        error: (err) => {
          this.isLoading = false;
          throw err;
        },
      });
  }

  approvalStatus: any = null
  userStatus: any = null
  filterByStatus(filterBy: string) {
    console.log("Filtering by approval status:", filterBy);
    this.approvalStatus = filterBy;
    console.log("Current filters - Approval Status:", this.approvalStatus, "User Status:", this.userStatus);
    this.fetchUsers();
  }

  getActionButtons(): any[] {
    if (this.approvalStatus && this.approvalStatus.toLowerCase().includes("pending")) {
      return [...this.approvalActions]
    } else {
      return [...this.actions]
    }
  }

  pageChangeEvent(event: { pageNumber: number; pageSize: number }) {
    console.log("Page change event:", event);
    this.pageNumber = event.pageNumber;
    this.pageSize = event.pageSize;
    this.getAllUsers();
  }

  EditUser(user: any) {
    console.log("Editing user:", user);
    const navigationExtras: NavigationExtras = {
      queryParams: {
        id: user?.id,
      }
    }
    this.router.navigate(['/admin/user-accounts/add-account'], navigationExtras);
  }

  openMakerCheckerDialog(row: any, actionType: "APPROVE" | "REJECT") {
    console.log("Opening Maker-Checker Dialog for action:", actionType, "on user:", row);
    const actionLabel = actionType === "APPROVE" ? "Approve User Account" : "Reject User Account";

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
          { label: "First Name", value: row.firstName },
          { label: "Last Name", value: row.lastName },
          { label: 'Email Address', value: row.email },
          { label: 'Role', value: row?.roleName }
        ],

        onConfirm: (decision: 'APPROVE' | 'REJECT', reason?: string) => {
          let apiCall: Observable<any>;
          const params = {
            entityId: row?.id,
            approvalStatus: actionType === "APPROVE" ? 'APPROVED' : 'REJECTED',
            remarks: reason ?? '',
            updateRecordsType: 'USER'
          }
          if (decision === 'REJECT' && !reason?.trim()) {
            this.snackbar.alertError('Rejection reason is required');
            return;
          }
          apiCall = this.userService.makerCheckerApproval(params);

          apiCall.subscribe({
            next: () => {
              this.getAllUsers()
              dialogRef.close();
            },
            error: (err) => { }
          });
        }
      }
    });
  }

  updateUserpassword(user) {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = "500px";
    dialogConfig.data = {
      user,
    };

    const dilaogRef = this.dialog.open(
      AdminUpdateUserPasswordComponent,
      dialogConfig
    );

    dilaogRef.afterClosed().subscribe((res) => {
      this.getAllUsers();
      this.getUserAnalytics();
    });

    console.log(user);
  }

  detailsCall(account) {
    console.log("Navigating to user:", account);
    this.router.navigate([
      "/admin/user-accounts/view-account",
      account.id,
    ]);
  }

  lockAccountCall(account) {
    const dialogRef = this.dialog.open(LockAccountComponent, {
      width: "920px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,
      data: {
        account: account,
        action: "details",
      },
    });

    dialogRef.afterClosed().subscribe((res) => {
      this.getAllUsers();
      this.getUserAnalytics();
    });
  }

  resetPassword(account: any) {
    this.selectedEmail = account.email;

    this.dialog.open(ResetPasswordComponent, {
      width: "920px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,
      data: {
        account: account,
      },
    });
  }

  updateRole(account: any) {
    this.selectedEmail = account.email;

    const dialogRef = this.dialog.open(UpdateRoleComponent, {
      data: {
        account: account,
      },
    });

    dialogRef.afterClosed().subscribe((res) => {
      this.getAllUsers();
      this.getUserAnalytics();
    });
  }

  unLockAccountCall(account) {
    const dialogRef = this.dialog.open(UnlockAccountComponent, {
      width: "920px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,
      data: {
        account: account,
        action: "details",
      },
    });

    dialogRef.afterClosed().subscribe((res) => {
      this.getAllUsers();
      this.getUserAnalytics();
    });
  }

  private computeCountsFromUsers(users: User[]) {
    this.activeAccounts = users.filter(
      u => this.getNormalizedStatus(u) === 'active'
    ).length;

    this.lockedAccounts = users.filter(
      u => this.getNormalizedStatus(u) === 'locked'
    ).length;

    this.deletedAccounts = users.filter(
      u => this.getNormalizedStatus(u) === 'deleted'
    ).length;

    this.totalAccounts = users.length;
  }

  getUserAnalytics() {
    this.userService.getUserAnalytics().subscribe({
      next: (res) => {
        if (!res || !Array.isArray(res) || res.length === 0) {
          // ⚠️ Fallback trigger
          this.computeCountsFromUsers(this.users);
          return;
        }

        this.activeAccounts = 0;
        this.lockedAccounts = 0;
        this.deletedAccounts = 0;

        res.forEach((each) => {
          switch ((each.status || '').toLowerCase()) {
            case "active":
              this.activeAccounts = each.count;
              break;
            case "locked":
              this.lockedAccounts = each.count;
              break;
            case "deleted":
              this.deletedAccounts = each.count;
              break;
          }
        });

        this.totalAccounts =
          this.activeAccounts +
          this.lockedAccounts +
          this.deletedAccounts;

        this.cdr.detectChanges();
      },

      error: () => {
        // 🚨 HARD fallback on API failure
        this.computeCountsFromUsers(this.users);
        this.cdr.detectChanges();
      }
    });
  }

  deleteCall(account) {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = "500px";
    dialogConfig.data = {
      account,
    };

    const dialogRef = this.dialog.open(DeleteAccountComponent, dialogConfig);

    dialogRef.afterClosed().subscribe((res) => {
      this.getAllUsers();
      this.getUserAnalytics();
    });
  }

  restoreAccount(account) {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = "500px";
    dialogConfig.data = {
      account,
    };

    const dialogRef = this.dialog.open(RestoreAccountComponent, dialogConfig);

    dialogRef.afterClosed().subscribe((res) => {
      this.getAllUsers();
      this.getUserAnalytics();
    });
  }

  updateUser(account) {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = "950px";
    dialogConfig.data = {
      account,
    };

    const dialogRef = this.dialog.open(ModifyAccountComponent, dialogConfig);

    dialogRef.afterClosed().subscribe((res) => {
      this.getAllUsers();
      this.getUserAnalytics();
    });
  }

  viewAccountLogs(userId) {
    this.router.navigate([`admin/user-accounts/account-logs/${userId}`]);
  }

  addNewUser() {
    this.router.navigate(["/admin/user-accounts/add-account"]);
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  selectedEmail: string = "";

  onContextMenu(event: MouseEvent, item: any) {
    event.preventDefault();
    this.contextMenuPosition.x = event.clientX + "px";
    this.contextMenuPosition.y = event.clientY + "px";
    this.contextMenu.menuData = { item: item };
    this.contextMenu.menu.focusFirstItem("mouse");
    this.contextMenu.openMenu();
  }

  killSession(item: any): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "820px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,
      data: {
        title: "Confirm Session Termination",
        message: `
    Are you sure you want to terminate the active session for
    <strong>${item.email}</strong>?
    This will immediately sign the user out of their current session. Any unsaved work may be
    lost, and the user will need to sign in again to regain access.
  `,
        confirmText: "Terminate",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;

      this.userService.kickOut(item.email).subscribe({
        next: () => {
          this.snackbar.alertSuccess("User session terminated successfully.");
          this.getAllUsers();
          this.getUserAnalytics();
        },
        error: (err) => {
          this.snackbar.alertError(err?.error?.message || "This user is not currently logged in.");
        },
      });
    });
  }
}
