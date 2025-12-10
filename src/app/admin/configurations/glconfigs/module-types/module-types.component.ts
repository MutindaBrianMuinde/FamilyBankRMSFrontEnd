import { Component, OnInit, ViewChild } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { AddModuleTypesComponent } from "./add-module-types/add-module-types.component";
import { ConfigshandlerService } from "../services/configshandler.service";
@Component({
  selector: "app-module-types",
  standalone: false,
  templateUrl: "./module-types.component.html",
  styleUrl: "./module-types.component.scss",
})
export class ModuleTypesComponent implements OnInit {
  displayedColumns: string[] = ["id", "moduleName", "status", "actions"];
  dataSource!: MatTableDataSource<any>;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  isLoading = true;
  moduleTypes: any[] = [];

  columns = [
    { label: "ID", field: "id" },
    { label: "Module Name", field: "moduleName" },
    { label: "Status", field: "status" },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.openModuleDialog("VIEW", row),
    },
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: any) => this.openModuleDialog("UPDATE", row),
    },
    {
      label: "Activate",
      icon: "check_circle",
      onClick: (row: any) => this.openModuleDialog("ACTIVATE", row),
    },
    {
      label: "Deactivate",
      icon: "block",
      onClick: (row: any) => this.openModuleDialog("DEACTIVATE", row),
    },
  ];

  tableHeaderButtons = [
    { id: "create", label: "Add", icon: "add", variant: "primary" },
    { id: "refresh", label: "Refresh", icon: "refresh", variant: "danger" },
  ];

  page = 0;
  size = 10;
  sortBy = "id";
  direction = "asc";

  constructor(
    private dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    this.getModules();
  }

  getModules(): void {
    this.isLoading = true;
    this.configService
      .getAllModuleTypes(this.page, this.size, this.sortBy, this.direction)
      .subscribe({
        next: (res: any) => {
          this.moduleTypes = res.result?.data || [];

          this.dataSource = new MatTableDataSource(this.moduleTypes);
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;
          this.isLoading = false;
        },
        error: (err) => {
          console.error("Error loading moduleTypes:", err);
          this.snackbar.alertError(
            "Failed to load moduleTypes: " + err.message
          );
          this.isLoading = false;
        },
      });
  }

  refresh(): void {
    this.getModules();
  }

  applyFilter(event: Event | string): void {
    let filterValue = "";
    if (typeof event === "string") {
      filterValue = event;
    } else {
      filterValue = (event.target as HTMLInputElement).value;
    }
    this.moduleTypes = this.moduleTypes.filter((item) =>
      Object.values(item).some((val) =>
        String(val).toLowerCase().includes(filterValue.trim().toLowerCase())
      )
    );
  }

  openModuleDialog(
    actionType: "ADD" | "UPDATE" | "VIEW" | "ACTIVATE" | "DEACTIVATE",
    data?: any
  ) {
    const dialogRef = this.dialog.open(AddModuleTypesComponent, {
      width: "600px",
      autoFocus: true,
      data: { actionType, data },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result === "success") this.refresh();
    });
  }

  addModuleType() {
    this.openModuleDialog("ADD");
  }

  editModuleType() {
    this.openModuleDialog("UPDATE");
  }

  activateModuleType() {
    this.openModuleDialog("ACTIVATE");
  }

  deactivateModuleType() {
    this.openModuleDialog("DEACTIVATE");
  }

  onHeaderButton(id: string) {
    switch (id) {
      case "refresh":
        this.refresh();
        break;
      case "create":
        this.addModuleType();
        break;
      default:
        console.warn("Unhandled header action", id);
    }
  }
}
