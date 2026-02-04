import { Component, OnInit, ViewChild } from "@angular/core";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfigshandlerService } from "../services/configshandler.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { MatDialog } from "@angular/material/dialog";
import { ViewModuleTypesComponent } from "./view-module-types/view-module-types.component";

@Component({
  selector: "app-module-types",
  standalone: false,
  templateUrl: "./module-types.component.html",
  styleUrl: "./module-types.component.scss",
})
export class ModuleTypesComponent implements OnInit {
  displayedColumns: string[] = ["id", "moduleName", "status", "actions"];
  columns = [
    { label: "ID", field: "index" },
    { label: "Process Type", field: "processType" },
    { label: "Recon Type", field: "reconType" },
    { label: "Module Name", field: "moduleName" },
    { label: "Status", field: "status", type: "badge" },
  ];
  dataSource!: MatTableDataSource<any>;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  isLoading = true;
  moduleTypes: any[] = [];

  page = 0;
  size = 10;
  sortBy = "id";
  direction = "asc";

  actions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewModules(row),
    },
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: any) =>
        this.router.navigate([
          "/admin/configurations/module-types/edit",
          row.id,
        ]),
    },
    {
      label: "Delete",
      icon: "delete",
      onClick: (row: any) => this.confirmDelete(row),
    },
  ];

  tableHeaderButtons = [
    { id: "create", label: "Add", icon: "add", variant: "gradient" },
  ];

  constructor(
    private router: Router,
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService,
    private dialog: MatDialog,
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
          this.snackbar.alertError("Failed to load Module Types" + err.message);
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

  addModuleType(): void {
    this.router.navigate([
      "/admin/configurations/module-types/add",
    ]);
  }

  viewModules(row: any) {
    this.dialog.open(ViewModuleTypesComponent, {
      width: '1000px',
      data: { module: row }
    });
  }

  onHeaderButton(id: string) {
    if (id === "create") this.addModuleType();
  }

  // confirmDelete(row: any): void {
  //   const confirmed = confirm(
  //     `Are you sure you want to delete "${row.moduleName}"?`
  //   );

  //   if (!confirmed) return;

  //   // this.configService.deleteModuleType(row.id).subscribe({
  //   //   next: () => {
  //   //     this.snackbar.alertSuccess("Module Type deleted successfully");
  //   //     this.refresh();
  //   //   },
  //   //   error: () => {
  //   //     this.snackbar.alertError("Failed to delete Module Type");
  //   //   },
  //   // });
  // }

   confirmDelete(row: any) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        width: '600px',
        data: {
          title: 'Delete Module Type',
          message: `Are you sure you want to delete the module type "${row.moduleName}"? This action cannot be undone.`,
          confirmText: 'Delete',
          cancelText: 'Cancel',
          // isWarning: true   // makes the confirm button red
        }
      });
    
      dialogRef.afterClosed().subscribe(result => {
        if (result) {
          // User clicked "Delete"
          this.configService.deleteModuleType(row.id).subscribe({
            next: () => {
              this.snackbar.alertSuccess(`Module type "${row.moduleName}" deleted successfully!`);
              this.refresh(); // reload table
            },
            error: (err) => {
              console.error('Delete failed:', err);
              this.snackbar.alertError(`Failed to delete module type: ${err.message}`);
            }
          });
        }
      });
    }
}
