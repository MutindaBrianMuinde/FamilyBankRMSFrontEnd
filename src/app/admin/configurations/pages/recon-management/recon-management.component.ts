import { Component, OnInit, ViewChild } from "@angular/core";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfigshandlerService } from "../../glconfigs/services/configshandler.service";
import { ModuleTypeHandlerService } from "../../glconfigs/services/module-type-handler.service";
import { NotificationService } from "src/app/data/services/notification.service";
import { ReconService } from "../../recon-status/recon.service";
// import { ConfigshandlerService }

@Component({
    selector: 'app-recon-management',
    templateUrl: './recon-management.component.html',
    styleUrls: ['./recon-management.component.sass'],
    standalone: false
})
export class ReconManagementComponent implements OnInit {
  displayedColumns: string[] = ["id", "moduleName", "status", "actions"];


    selectedModuleTypeId: number | null = null;

  columns = [
    { label: "ID", field: "index" },
    { label: "Recon Date", field: "reconDate" },
    { label: "Process Type", field: "processType" },
    { label: "Processed Time", field: "processed_time" },
    { label: "Recon Type", field: "recon_Type" },
    { label: "Total Matched", field: "total_matched" },
    { label: "Total Unmatched", field: "total_unmatched" },
    { label: "Retry Count", field: "retry_count" },
    { label: "GL Account", field: "gl_account" },
    { label: "Start Date", field: "start_date" },
  { label: "End Date", field: "end_date" },
    { label: "Status", field: "status", type: "badge" },
  ];
  dataSource!: MatTableDataSource<any>;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  isLoading = true;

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
    private snackbar: SnackbarService,
    private moduleTypeHandler: ModuleTypeHandlerService,
    private reconService: ReconService,
    private notificationService: NotificationService,
  ) {}


  
  
ngOnInit(): void {
  this.moduleTypeHandler.loadModuleTypes(
    () => {
      this.getAllRecons(); 
    },
    (err) => {
      this.snackbar.alertError('Failed to load module types');
      this.isLoading = false;
    }
  );
}

  get moduleTypes() {
    return this.moduleTypeHandler.moduleTypes;
  }
  
  get moduleTypeOptions() {
    return this.moduleTypeHandler.moduleTypeOptions;
  }



// Update getAllRecons method
getAllRecons(moduleTypeId: number | null = null): void {
  this.isLoading = true;
  this.selectedModuleTypeId = moduleTypeId;

  this.reconService.getReconsByModuleType(0, 1000, moduleTypeId).subscribe({
    next: (res) => this.handleReconsResponse(res),
    error: (err) => this.handleError(err),
  });
}

// Add response handler
private handleReconsResponse(res: any[]) {
  const recons = res.map(recon => ({
    ...recon,
    moduleTypeName: this.moduleTypes.find(m => m.id === recon.moduleTypeId)?.name || "Unknown",
  }));
  
  // Update your data source
  this.dataSource = new MatTableDataSource(recons);
  this.dataSource.paginator = this.paginator;
  this.dataSource.sort = this.sort;
  this.isLoading = false;
}

// Update handleError to use notificationService
private handleError(err: any) {
  this.isLoading = false;
  this.notificationService.alertError(err.error?.message || "Failed to load recons");
}

// Uncomment and implement the filter change handler
onModuleTypeFilterChange(moduleTypeId: number | null): void {
  this.getAllRecons(moduleTypeId);
}



  refresh(): void {
    this.moduleTypeHandler.loadModuleTypes()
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
