import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, ViewChild } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatMenuTrigger } from "@angular/material/menu";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { RoleService } from "../../data/services/role.service";
import { UserError } from "../../../../shared/data/error";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { NotificationService } from "src/app/data/services/notification.service";
import { PermissionsReference } from "src/app/data/types/permissions-reference";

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
    },
    {
      label: "Delete",
      icon: "delete",
      permission: this.PermissionsReference.DELETE_ROLE,
      show: (row: any) => row.status == 1,
      onClick: (row: any) => this.deleteRoleCall(row),
    },
  ];

  constructor(
    private router: Router,
    private roleService: RoleService,
    private snackbar: SnackbarService,
     private dialog: MatDialog,
     private notificationService: NotificationService,
  ) {}

  ngOnInit(): void {
    this.getRoles();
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

  getRoles() {
    this.roleService.getAllRoles().subscribe(
      (res) => {
        this.Roles = res.roles;

        if (!!this.Roles) {
          this.isLoading = false;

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

  // editRoleCall(data) {
  //   this.router.navigate([`/admin/roles/add`], {
  //     state: {
  //       function_type: "UPDATE",
  //       data,
  //     },
  //   });
  // }

  editRoleCall(data) {
  this.router.navigate(['/admin/roles/edit', data.id]);
}

  deleteRoleCall(data: any) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        width: "600px",
        data: {
          title: "Delete Role",
          message: `Are you sure you want to delete the role "${data.name}"? This action cannot be undone.`,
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
}
