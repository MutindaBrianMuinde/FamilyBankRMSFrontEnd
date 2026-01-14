import { Component, Inject, OnInit } from "@angular/core";
import { MAT_DIALOG_DATA, MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../../../glconfigs/services/configshandler.service";
import { AddSrcLocationComponent } from "../add-src-location/add-src-location.component";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { SnackbarService } from "src/app/shared/services/snackbar.service";

interface FileSource {
  id?: number;
  sourceType: "EMAIL" | "SFTP" | "API" | "DATABASE";
  localPath?: string;
  remotePath?: string;
  hostname?: string;
  port?: number;
  username: string;
  password?: string;
  apiKey?: string;
  query?: string;
  status: boolean;
  reconFileConfigId: number;
  databaseType?: string;
  databaseName?: string;
  collectionName?: string;
  authDatabase?: string;
  clientId?: string;
  clientSecret?: string;
  emailAccountType?: string;
}

@Component({
  selector: "app-maintain-src-location",
  templateUrl: "./maintain-src-location.component.html",
  styleUrls: ["./maintain-src-location.component.scss"],
  standalone: false,
})
export class MaintainSrcLocationComponent implements OnInit {
  columns = [
    {
      label: "ID",
      field: "index",
    },
    {
      label: "Source Type",
      field: "sourceType",
      type: "badge",
      badgeText: (row: any) => row.sourceType,
      badgeClass: (row: any) => this.getSourceTypeBadge(row.sourceType),
    },
    {
      label: "Hostname",
      field: "hostname",
      fallback: "N/A",
    },
    {
      label: "Username",
      field: "username",
    },
    {
      label: "Port",
      field: "port",
      fallback: "N/A",
    },
    {
      label: "Config ID",
      field: "reconFileConfigId",
    },
    {
      label: "Status",
      field: "status",
      type: "badge",
      badgeText: (row: any) => this.getStatusText(row.status),
      badgeClass: (row: any) => this.getStatusClass(row.status),
    },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: FileSource) => this.viewFileSource(row),
    },
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: FileSource) => this.editFileSource(row),
    },
    {
      label: "Delete",
      icon: "delete",
      show: (row: FileSource) => row.status === true,
      onClick: (row: FileSource) => this.deactivateFileSource(row),
    },
    // {
    //   label: "Deactivate",
    //   icon: "lock",
    //   show: (row: FileSource) => row.status === true,
    //   onClick: (row: FileSource) => this.deactivateFileSource(row),
    // },
    // {
    //   label: "Activate",
    //   icon: "unlock",
    //   show: (row: FileSource) => row.status === false,
    //   onClick: (row: FileSource) => this.activateFileSource(row),
    // },
  ];

  tableHeaderButtons = [
    {
      id: "create",
      label: "Add File Source",
      icon: "add",
      variant: "gradient",
    },
    // {
    //   id: "refresh",
    //   label: "Refresh",
    //   icon: "refresh",
    //   variant: "danger",
    // },
  ];

  fileSources: FileSource[] = [];
  filteredFileSources: FileSource[] = [];
  isLoading = true;

  constructor(
    private dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService,
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    this.loadFileSources();
  }

  loadFileSources(): void {
    this.isLoading = true;

    this.configService.getAllFileSources().subscribe({
      next: (res: any) => {
        const rawData = res.result?.data || [];

        this.fileSources = rawData.map((item: any) => ({
          ...item,

          // ✅ flatten nested object
          reconFileConfigId: item.reconFileConfig?.id ?? "N/A",

          // ✅ ensure explicit values
          sourceType: item.sourceType ?? "N/A",
          status:
            item.status === true || item.status === false ? item.status : false,
        }));

        this.filteredFileSources = [...this.fileSources];
        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        this.notificationService.alertError(
          err.error?.message || "Failed to load file sources"
        );
      },
    });
  }

  refresh(): void {
    this.loadFileSources();
  }

  onHeaderButton(id: string): void {
    switch (id) {
      case "create":
        this.addFileSource();
        break;
      case "refresh":
        this.refresh();
        break;
      default:
        console.warn("Unhandled header button:", id);
    }
  }

  applyFilter(event: Event): void {
    const value = (event.target as HTMLInputElement).value.toLowerCase().trim();

    if (!value) {
      this.filteredFileSources = [...this.fileSources];
      return;
    }

    this.filteredFileSources = this.fileSources.filter((fs) =>
      Object.values(fs).some((v) =>
        String(v ?? "")
          .toLowerCase()
          .includes(value)
      )
    );
  }

  // addFileSource(): void {
  //   const dialogRef = this.dialog.open(AddSrcLocationComponent, {
  //     width: "95vw",
  //     maxWidth: "1000px",
  //     maxHeight: "90vh",
  //     panelClass: "file-source-dialog",
  //     autoFocus: true,
  //   });

  //   dialogRef.afterClosed().subscribe((result) => {
  //     if (result) {
  //       this.refresh();
  //     }
  //   });
  // }

  addFileSource(): void {
  // Navigate to the 'add' route instead of opening a dialog
  this.router.navigate(['/admin/configurations/src-location/add']).then(() => {
    // Optional: perform an action after navigation
    // e.g., you might want to refresh data after returning from this page
  });
}

  // viewFileSource(data: FileSource): void {
  //   this.router.navigate(
  //     ["/admin/configurations/file-source-maintenance/view"],
  //     {
  //       state: {
  //         function_type: "VIEW",
  //         data,
  //       },
  //     }
  //   );
  // }

  viewFileSource(data: FileSource): void {
  const dialogRef = this.dialog.open(AddSrcLocationComponent, {
    width: "95vw",
    maxWidth: "1000px",
    maxHeight: "90vh",
    panelClass: "file-source-dialog",
    autoFocus: true,
    data: {
      mode: "view",
      fileSource: data,
    },
    disableClose: true, // optional: prevent closing by clicking outside
  });

  // You may or may not want to refresh after closing view
  dialogRef.afterClosed().subscribe((result) => {
    if (result) {
      this.refresh();
    }
  });
}

  editFileSource(data: FileSource): void {
    console.log("Editing File Source:", data);
    const dialogRef = this.dialog.open(AddSrcLocationComponent, {
      width: "95vw",
      maxWidth: "1000px",
      maxHeight: "90vh",
      panelClass: "file-source-dialog",
      autoFocus: true,
      data: {
        mode: "edit",
        fileSource: data,
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.notificationService.alertSuccess(
          "File Source updated successfully"
        );
        this.refresh();
      }
    });
  }
    
  deactivateFileSource(row: any) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Delete File Source',
        message: `Are you sure you want to delete the file source "${row.sourceType}"? This action cannot be undone.`,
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

  activateFileSource(data: FileSource): void {
    if (
      !confirm(
        `Activate File Source "${data.sourceType}" for Config ID ${data.reconFileConfigId}?`
      )
    ) {
      return;
    }

    this.configService.activateFileSource(data.id).subscribe({
      next: () => {
        this.notificationService.alertSuccess(
          "File Source activated successfully"
        );
        this.refresh();
      },
      error: (err) => {
        const msg = err.error?.message || "Failed to activate File Source";
        this.notificationService.alertError(msg);
      },
    });
  }

  getStatusClass(status: boolean): string {
    return status ? "badge-success" : "badge-danger";
  }

  getStatusText(status: boolean): string {
    return status ? "Active" : "Inactive";
  }

  getSourceTypeBadge(sourceType: string): string {
    const badgeMap: Record<string, string> = {
      EMAIL: "badge-info",
      SFTP: "badge-primary",
      API: "badge-warning",
      DATABASE: "badge-success",
    };

    return badgeMap[sourceType] || "badge-secondary";
  }
}
