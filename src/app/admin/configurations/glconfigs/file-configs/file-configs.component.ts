import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, ViewChild, AfterViewInit } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatMenuTrigger } from "@angular/material/menu";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { ActivatedRoute, Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../services/configshandler.service";
import { AddFileConfigsComponent } from "./add-file-configs/add-file-configs.component";

interface FileConfiguration {
  id?: number;
  glMaintenanceId: number;
  glName?: string;
  fileType: "CORE" | "THIRD_PARTY";
  fileName: string;
  fileExtension: string;
  fileDateFormat: string;
  status: boolean;
}
@Component({
  standalone: false,
  selector: "app-file-configs",
  templateUrl: "./file-configs.component.html",
  styleUrl: "./file-configs.component.scss",
})
export class FileConfigsComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = [
    "fileName",
    "fileExtension",
    "fileType",
    "fileDateFormat",
    "glMaintenanceName",
    "status",
    "actions",
  ];

  columns = [
    { label: "ID", field: "id" },
    { label: "File Name", field: "fileName" },
    { label: "File Extension", field: "fileExtension" },
    {
      label: "File Type",
      field: "fileType",
      type: "badge",
      badgeFn: (v: any) => this.getFileTypeClass(v),
    },
    { label: "Date Format", field: "fileDateFormat" },
    { label: "GL Maintenance", field: "glMaintenanceName" },
    {
      label: "Status",
      field: "status",
      // type: "badge",
      badgeFn: (v: any) => this.getStatusClass(v),
      textFn: (v: any) => this.getStatusText(v),
    },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewFileConfiguration(row),
    },
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: any) => this.editFileConfiguration(row),
    },

    // SHOW ONLY WHEN status === true
    {
      label: "Deactivate",
      icon: "lock",
      show: (row: any) => row.status === true,
      onClick: (row: any) => this.deactivateFileConfiguration(row),
    },

    // SHOW ONLY WHEN status === false
    {
      label: "Activate",
      icon: "check_circle",
      show: (row: any) => row.status === false,
      onClick: (row: any) => this.activateFileConfiguration(row),
    },
  ];

  dataSource: MatTableDataSource<FileConfiguration>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  contextMenu: MatMenuTrigger;
  contextMenuPosition = { x: "0px", y: "0px" };
  selection = new SelectionModel<FileConfiguration>(true, []);

  data: any;
  error: any;
  isLoading: boolean = true;
  fileConfigurations: FileConfiguration[] = [];

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private route: ActivatedRoute,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService
  ) {
    this.dataSource = new MatTableDataSource<FileConfiguration>([]);
  }

  ngOnInit(): void {
    this.loadFileConfigurations();
  }

  ngAfterViewInit(): void {
    if (this.dataSource) {
      setTimeout(() => {
        this.dataSource.paginator = this.paginator;
        this.dataSource.sort = this.sort;
      });
    }
  }
  loadFileConfigurations(): void {
    this.isLoading = true;

    this.configService.getAllFileConfigurations().subscribe({
      next: (res) => {
        this.fileConfigurations = res.result?.data || res;

        this.dataSource.data = this.fileConfigurations;

        setTimeout(() => {
          if (this.paginator) {
            this.dataSource.paginator = this.paginator;
          }
          if (this.sort) {
            this.dataSource.sort = this.sort;
          }
        });

        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error fetching file configurations:", err);
        this.isLoading = false;
        const errorMsg =
          err.error?.message ||
          err.message ||
          "Failed to load file configurations";
        this.notificationService.alertError(errorMsg);
      },
    });
  }
  refresh(): void {
    this.loadFileConfigurations();
  }
   addFileConfiguration(): void {
    console.log("Navigating to add GL Account");
    console.log(this.route);
  this.router.navigate(['/admin/configurations/file-configs/create-config']);
}
  // addFileConfiguration(): void {
  //   const dialogConfig = new MatDialogConfig();
  //   dialogConfig.disableClose = false;
  //   dialogConfig.autoFocus = true;
  //   dialogConfig.width = "95vw";
  //   dialogConfig.maxWidth = "1000px";
  //   dialogConfig.maxHeight = "90vh";
  //   dialogConfig.panelClass = "file-configuration-dialog";

  //   const dialogRef = this.dialog.open(AddFileConfigsComponent, dialogConfig);

  //   dialogRef.afterClosed().subscribe((result) => {
  //     if (result) {
  //       this.refresh();
  //     }
  //   });
  // }
  // viewFileConfiguration(data: FileConfiguration): void {
  //   this.router.navigate(
  //     [`/admin/configurations/file-configuration/view-file-configuration`],
  //     {
  //       state: {
  //         function_type: "VIEW",
  //         data,
  //       },
  //     }
  //   );
  // }
  // editFileConfiguration(data: FileConfiguration): void {
  //   const dialogConfig = new MatDialogConfig();
  //   dialogConfig.disableClose = false;
  //   dialogConfig.autoFocus = true;
  //   dialogConfig.width = "95vw";
  //   dialogConfig.maxWidth = "1000px";
  //   dialogConfig.maxHeight = "90vh";
  //   dialogConfig.panelClass = "file-configuration-dialog";
  //   dialogConfig.data = {
  //     mode: "edit",
  //     fileConfiguration: data,
  //   };

  //   const dialogRef = this.dialog.open(AddFileConfigsComponent, dialogConfig);

  //   dialogRef.afterClosed().subscribe((result) => {
  //     if (result) {
  //       this.notificationService.alertSuccess(
  //         "File Configuration updated successfully"
  //       );
  //       this.refresh();
  //     }
  //   });
  // }
  viewFileConfiguration(data: FileConfiguration): void {
    this.router.navigate(
      ['/admin/configurations/file-configs/create-config'],
      {
        queryParams: { id: data.id, mode: 'view' }
      }
    );
  }

  editFileConfiguration(data: FileConfiguration): void {
    this.router.navigate(
      ['/admin/configurations/file-configs/create-config'],
      {
        queryParams: { id: data.id, mode: 'edit' }
      }
    );
  }
  deactivateFileConfiguration(data: FileConfiguration): void {
    if (
      confirm(
        `Are you sure you want to deactivate File Configuration "${data.fileName}"?`
      )
    ) {
      this.configService.deleteFileConfiguration(data.id).subscribe({
        next: (response) => {
          this.notificationService.alertSuccess(
            "File Configuration deactivated successfully"
          );
          this.refresh();
        },
        error: (err) => {
          const errorMsg =
            err.error?.message || "Failed to deactivate File Configuration";
          this.notificationService.alertError(errorMsg);
        },
      });
    }
  }

  activateFileConfiguration(data: FileConfiguration): void {
    if (
      confirm(
        `Are you sure you want to activate File Configuration "${data.fileName}"?`
      )
    ) {
      this.configService.deleteFileConfiguration(data.id).subscribe({
        next: (response) => {
          this.notificationService.alertSuccess(
            "File Configuration activated successfully"
          );
          this.refresh();
        },
        error: (err) => {
          const errorMsg =
            err.error?.message || "Failed to activate File Configuration";
          this.notificationService.alertError(errorMsg);
        },
      });
    }
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;

    if (!this.dataSource) {
      return;
    }

    this.dataSource.filter = filterValue.trim().toLowerCase();

    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }
  exportToExcel(): void {
    this.notificationService.alertInfo("Exporting to Excel...");

    this.configService.downloadFileConfigurationTemplate().subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `File_Configurations_Export_${new Date().getTime()}.xlsx`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.notificationService.alertSuccess("Export completed successfully");
      },
      error: (err) => {
        const errorMsg = err.error?.message || "Failed to export data";
        this.notificationService.alertError(errorMsg);
      },
    });
  }
  getStatusClass(status: boolean): string {
    return status ? "badge-success" : "badge-danger";
  }
  getStatusText(status: boolean): string {
    return status ? "Active" : "Inactive";
  }
  getFileTypeClass(fileType: string): string {
    return fileType === "CORE" ? "badge-primary" : "badge-info";
  }
}
