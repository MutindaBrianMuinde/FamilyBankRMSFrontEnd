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

@Component({
  selector: "app-roles",
  templateUrl: "./roles.component.html",
  styleUrls: ["./roles.component.sass"],
  standalone: false,
})
export class RolesComponent implements OnInit {
  Roles: any[] = [];
  isLoading = true;
  dataSource: MatTableDataSource<any>;

  @ViewChild(MatPaginator) paginator: MatPaginator;
  @ViewChild(MatSort) sort: MatSort;

  columns = [
    { label: "ID", field: "index" },
    { label: "Name", field: "name" },
    { label: "Created Date", field: "creationDate", type: "date" },
    { label: "Status", field: "status", type: "badge" },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewRoleCall(row),
    },
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: any) => this.editRoleCall(row),
    },
    {
      label: "Delete",
      icon: "delete",
      show: (row: any) => row.status == 1,
      onClick: (row: any) => this.deleteRoleCall(row),
    },
  ];

  tableHeaderButtons = [
    { id: "create", label: "Add", icon: "add", variant: "gradient" },
    // { id: "refresh", label: "Refresh", icon: "refresh", variant: "danger" },
  ];

  constructor(
    private router: Router,
    private roleService: RoleService,
    private snackbar: SnackbarService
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

  viewRoleCall(data) {
    console.log(data);
    this.router.navigate([`/admin/roles/add`], {
      state: {
        function_type: "VIEW",
        data,
      },
    });
  }

  editRoleCall(data) {
    this.router.navigate([`/admin/roles/add`], {
      state: {
        function_type: "UPDATE",
        data,
      },
    });
  }

  deleteRoleCall(data) {
    this.router.navigate([`/admin/roles/add`], {
      state: {
        function_type: "DELETE",
        data,
      },
      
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
