import { SelectionModel } from "@angular/cdk/collections";
import {
  Component,
  ElementRef,
  OnInit,
  TemplateRef,
  ViewChild,
} from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatMenuTrigger } from "@angular/material/menu";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { takeUntil, throwError } from "rxjs";
import { UserService } from "src/app/data/services/user.service";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { AccountDetailsComponent } from "../account-details/account-details.component";
import { DeleteAccountComponent } from "../delete-account/delete-account.component";
import { AdminUpdateUserPasswordComponent } from "../dialogs/admin-update-user-password/admin-update-user-password.component";
import { LockAccountComponent } from "../lock-account/lock-account.component";
import { ModifyAccountComponent } from "../modify-account/modify-account.component";
import { RestoreAccountComponent } from "../restore-account/restore-account.component";
import { UnlockAccountComponent } from "../unlock-account/unlock-account.component";
import { UpdateAccountComponent } from "../update-account/update-account.component";
import { User } from "../../../../core/models/user";
import { UserError } from "../../../../shared/data/error";
import { ResetPasswordComponent } from "../reset-password/reset-password.component";

@Component({
  selector: "app-users",
  templateUrl: "./users.component.html",
  styleUrls: ["./users.component.sass"],
  standalone: false,
})
export class UsersComponent extends BaseComponent implements OnInit {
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

  constructor(
    private userService: UserService,
    public dialog: MatDialog,
    private router: Router,
    private snackbar: SnackbarService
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
    { label: "ID", field: "id" },
    { label: "Username", field: "username" },
    { label: "Firstname", field: "firstName" },
    { label: "Lastname", field: "lastName" },
    { label: "Email", field: "email" },
    { label: "Status", field: "status", type: "badge" },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: User) => this.detailsCall(row),
    },
    { label: "Edit", icon: "edit", onClick: (row: User) => this.editCall(row) },
    {
      label: "Lock",
      icon: "lock",
      onClick: (row: User) => this.lockAccountCall(row),
      show: (row: any) => row.status?.toLowerCase() === "active", // only show for active users
    },
    {
      label: "Unlock",
      icon: "lock_open",
      onClick: (row: User) => this.unLockAccountCall(row),
      show: (row: any) => row.status?.toLowerCase() === "locked", // only show for locked users
    },
  ];

  tableHeaderButtons = [
    { id: "create", label: "Add", icon: "add", variant: "gradient" },
    // { id: "refresh", label: "Refresh", icon: "refresh", variant: "danger" },
  ];

  onHeaderButton(id: string) {
    switch (id) {
      case "create":
        this.addNew();
        break;
      case "refresh":
        this.refresh();
        break;
    }
  }

  ngOnInit(): void {
    this.getAllUsers();
    this.getUserAnalytics();
  }

  refresh() {
    this.getAllUsers();
    this.getUserAnalytics();
  }

  getAllUsers() {
    this.userService
      .fetchAllUserAccounts()
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          this.users = res.users;

          console.log("Users ", this.users);

          if (this.users.length > 0) {
            this.isLoading = false;

            this.dataSource = new MatTableDataSource<any>(this.users);
            this.dataSource.paginator = this.paginator;
            this.dataSource.sort = this.sort;
          }
        },
        error: (err) => {
          this.isLoading = false;
          throw err;
        },
      });
  }

  editCall(user) {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = "700px";
    dialogConfig.data = {
      user,
    };

    const dilaogRef = this.dialog.open(UpdateAccountComponent, dialogConfig);

    dilaogRef.afterClosed().subscribe((res) => {
      this.getAllUsers();
      this.getUserAnalytics();
    });

    console.log(user);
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
     console.log("Account being sent:", account);
    const dialogRef = this.dialog.open(AccountDetailsComponent, {
      data: {
        account: account,
        action: "details",
      },
      width: "600px",
    });
    dialogRef.afterClosed().subscribe((res) => {
      this.getAllUsers();
      this.getUserAnalytics();
    });
  }

  lockAccountCall(account) {
    const dialogRef = this.dialog.open(LockAccountComponent, {
      data: {
        account: account,
        action: "details",
      },
      width: "600px",
    });

    dialogRef.afterClosed().subscribe((res) => {
      this.getAllUsers();
      this.getUserAnalytics();
    });
  }

  resetPassword(account: any) {
    this.selectedEmail = account.email;

    this.dialog.open(ResetPasswordComponent, {
      data: {
        account: account,
      },
    });
  }

  unLockAccountCall(account) {
    const dialogRef = this.dialog.open(UnlockAccountComponent, {
      data: {
        account: account,
        action: "details",
      },
      width: "600px",
    });

    dialogRef.afterClosed().subscribe((res) => {
      this.getAllUsers();
      this.getUserAnalytics();
    });
  }

  getUserAnalytics() {
    this.userService.getUserAnalytics().subscribe({
      next: (res) => {
        res.forEach((each) => {
          switch (each.status.toLowerCase()) {
            case "active":
              this.activeAccounts = each.count;
              break;
            case "locked":
              this.lockedAccounts = each.count;
              break;
            case "deleted":
              this.deletedAccounts = each.count;
          }
          (this.totalAccounts = this.activeAccounts + this.lockedAccounts),
            this.deletedAccounts;
          console.log(this.totalAccounts);
        });
      },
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
    dialogConfig.width = "600px";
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

  addNew() {
    this.router.navigate(["/admin/user-accounts/add-account"]);
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  // context menu
  selectedEmail: string = "";

  onContextMenu(event: MouseEvent, item: any) {
    event.preventDefault();
    this.contextMenuPosition.x = event.clientX + "px";
    this.contextMenuPosition.y = event.clientY + "px";
    this.contextMenu.menuData = { item: item };
    this.contextMenu.menu.focusFirstItem("mouse");
    this.contextMenu.openMenu();
  }

  killSession(item: any) {
    if (item.isLoggedIn) {
      const confirmation = window.confirm(
        "Are you sure you want to kick " + item.email
      );
      if (confirmation) {
        this.userService.kickOut(item.email).subscribe({
          next: (res) => {
            this.snackbar.showNotification(
              "User kicked out of the system.",
              "snackbar-success"
            );
            this.getAllUsers();
            this.getUserAnalytics();
          },
          error: (err) => {
            throw new UserError(err.message);
          },
        });
      } else {
        throw new UserError("User not logged in");
      }
    }
  }
}
