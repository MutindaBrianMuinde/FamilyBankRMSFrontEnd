import { Component, OnInit, ViewChild } from "@angular/core";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfigshandlerService, ModuleType } from "../../../admin/configurations/glconfigs/services/configshandler.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { MatDialog } from "@angular/material/dialog";


export interface TableColumn {
  label: string;
  field: string;
  type?: 'badge' | 'date';
  extraField?: string;
  width?: string;
  maxChars?: number;
}



@Component({
  selector: 'app-engine-context',
  standalone: false,
  templateUrl: './engine-context.component.html',
  styleUrl: './engine-context.component.scss',
})
export class EngineContextComponent  implements OnInit {


  columns = [
    { label: "#", field: "index", width: "5ch" },
      { label: "Module Type", field: "moduleTypeName", width: "10ch" },
    { label: "Source Type", field: "sourceType", width: "10ch" },
    { label: "Amt Operation", field: "operation", width: "10ch" },
    { label: "Divisor Value", field: "operationValue", type: "10ch" },
    { label: "Column Name", field: "columnName", type: "10ch" },
  ];
  dataSource!: MatTableDataSource<any>;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  isLoading = true;
  engineContext: any[] = [];

  page = 0;
  size = 100;
  sortBy = "id";
  direction = "desc";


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
      // onClick: (row: any) => this.confirmDelete(row),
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
    this.getEngineContext();
  }




getEngineContext(): void {
    this.isLoading = true;
    this.engineContext = [];

    this.configService
        .getAllEngineContexts(this.page, this.size, this.sortBy, this.direction)
        .subscribe({
            next: (data: any[]) => { 
                this.engineContext = data || [];
                this.isLoading = false;
            },
            error: (err) => {
                console.error('Full error object:', err);
                this.engineContext = [];
                this.isLoading = false;
                this.snackbar.alertError(
                    'Failed to load Engine Contexts: ' + (err?.message || 'Unknown error')
                );
            },
        });
}



  refresh(): void {
    this.getEngineContext();
  }


 applyFilter(event: Event | string): void {
    let filterValue = "";
    if (typeof event === "string") {
      filterValue = event;
    } else {
      filterValue = (event.target as HTMLInputElement).value;
    }
    this.engineContext = this.engineContext.filter((item) =>
      Object.values(item).some((val) =>
        String(val).toLowerCase().includes(filterValue.trim().toLowerCase())
      )
    );
  }



addEngineContext(): void {
    this.router.navigate([
      "/users/engine-context/add",
    ]);
  }

  // viewModules(row: any) {
  //   this.dialog.open(ViewModuleTypesComponent, {
  //     width: '1000px',
  //     data: { module: row }
  //   });
  // }

  onHeaderButton(id: string) {
    if (id === "create") this.addEngineContext();
  }

   confirmDelete(row: any) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        width: '600px',
        data: {
          title: 'Delete Module Type',
          message: `Are you sure you want to delete the module type "${row.moduleName}"? This action cannot be undone.`,
          confirmText: 'Delete',
          cancelText: 'Cancel',
        }
      });
    
      dialogRef.afterClosed().subscribe(result => {
        if (result) {
          this.configService.deleteModuleType(row.id).subscribe({
            next: () => {
              this.snackbar.alertSuccess(`Module type "${row.moduleName}" deleted successfully!`);
              this.refresh(); 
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
