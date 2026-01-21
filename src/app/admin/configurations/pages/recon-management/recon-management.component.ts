import { Component, OnInit, ViewChild } from "@angular/core";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfigshandlerService } from "../../glconfigs/services/configshandler.service";
// import { ConfigshandlerService }

@Component({
    selector: 'app-recon-management',
    templateUrl: './recon-management.component.html',
    styleUrls: ['./recon-management.component.sass'],
    standalone: false
})
export class ReconManagementComponent implements OnInit {
  displayedColumns: string[] = ["id", "moduleName", "status", "actions"];
  columns = [
    { label: "ID", field: "index" },
    { label: "reconDate", field: "reconDate" },
    { label: "processType", field: "processType" },
    { label: "processedTime", field: "processed_time" },
    { label: "reconType", field: "recon_Type" },
    { label: "matched", field: "total_matched" },
    { label: "unMatched", field: "total_unmatched" },
    { label: "retryCount", field: "retry_count" },
    { label: "glAccount", field: "gl_account" },
    { label: "startDate", field: "start_date" },
    { label: "endDate", field: "end_date" },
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
      onClick: (row: any) =>
        this.router.navigate([
          "/admin/configurations/module-types/view",
          row.id,
        ]),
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
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    // this.getModules();
  }

  // getModules(): void {
  //   this.isLoading = true;
  //   this.configService
  //     .getAllModuleTypes(this.page, this.size, this.sortBy, this.direction)
  //     .subscribe({
  //       next: (res: any) => {
  //         this.moduleTypes = res.result?.data || [];
  //         this.dataSource = new MatTableDataSource(this.moduleTypes);
  //         this.dataSource.paginator = this.paginator;
  //         this.dataSource.sort = this.sort;
  //         this.isLoading = false;
  //       },
  //       error: (err) => {
  //         this.snackbar.alertError("Failed to load Module Types" + err.message);
  //         this.isLoading = false;
  //       },
  //     });
  // }

  refresh(): void {
    // this.getModules();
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

  gotoRecon(): void {
    this.router.navigate([
      "/users/reconciliation-dashboard",
    ]);
  }

  onHeaderButton(id: string) {
    if (id === "create") this.gotoRecon();
  }

  confirmDelete(row: any): void {
    const confirmed = confirm(
      `Are you sure you want to delete "${row.moduleName}"?`
    );

    if (!confirmed) return;

    // this.configService.deleteModuleType(row.id).subscribe({
    //   next: () => {
    //     this.snackbar.alertSuccess("Module Type deleted successfully");
    //     this.refresh();
    //   },
    //   error: () => {
    //     this.snackbar.alertError("Failed to delete Module Type");
    //   },
    // });
  }
}
