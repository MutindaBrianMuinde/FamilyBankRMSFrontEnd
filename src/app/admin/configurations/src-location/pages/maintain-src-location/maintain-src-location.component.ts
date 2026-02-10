import { Component, Inject, OnInit } from "@angular/core";
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogConfig,
} from "@angular/material/dialog";
import { Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../../../glconfigs/services/configshandler.service";
import { AddSrcLocationComponent } from "../add-src-location/add-src-location.component";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ReusableSrcLocationComponent } from "../reusable-src-location/reusable-src-location.component";
// import { MoveFilesDialogComponent, MoveFilesDialogData, MoveFilesDialogResult } from "../move-files-dialog/move-files-dialog.component";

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
      width: "5ch"
    },
    {
      label: "Source Type",
      field: "sourceType",
      width: "5ch"
    },
    {
      label: "Hostname",
      field: "hostname",
      fallback: "N/A",
      width: "10ch"
    },
    {
      label: "Port",
      field: "port",
      fallback: "N/A",
      width: "5ch"
    },
    {
      label: "File Name",
      field: "reconFileConfigName",
      width: "7ch"
    },
    {
      label: "Status",
      field: "status",
      type: "badge",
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
      label: "Download",
      icon: "download",
      // onClick: (row: FileSource) => this.openMoveFilesDialog(row.sourceType),
    },
    {
      label: "Delete",
      icon: "delete",
      show: (row: FileSource) => row.status === true,
      onClick: (row: FileSource) => this.deactivateFileSource(row),
    },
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
          reconFileConfigId: item.reconFileConfig?.id ?? "N/A",
          reconFileConfigName: item.reconFileConfig?.fileName ?? "N/A",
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

  addFileSource(): void {
    this.router
      .navigate(["/admin/configurations/src-location/add"])
      .then(() => {});
  }

  viewFileSource(row: any) {
    this.dialog.open(ReusableSrcLocationComponent, {
      width: '1000px',
      data: { src: row }
    });
  }

  editFileSource(data: FileSource): void {
    console.log("Editing file source:", data);
    this.router.navigate(["/admin/configurations/src-location/add"], {
      state: {
        function_type: "EDIT",
        data: data,
      },
    });
  }

  // openMoveFilesDialog(sourceType: string): void {
  //   const dialogData: MoveFilesDialogData = {
  //     title: 'Move Files',
  //     message: sourceType === 'EMAIL' 
  //       ? 'Select the date range for emails to download:' 
  //       : `Select the date for files to download from ${sourceType}:`,
  //     confirmText: 'Move Folder',
  //     cancelText: 'Cancel',
  //     showFileOption: sourceType === 'SFTP', // Only show "Move File" button for SFTP
  //     fileButtonText: 'Move File',
  //     sourceType: sourceType
  //   };

  //   // const dialogRef = this.dialog.open(MoveFilesDialogComponent, {
  //   //   disableClose: true,
  //   //   width: '560px',
  //   //   maxWidth: '90vw',
  //   //   panelClass: 'move-files-dialog',
  //   //   data: dialogData
  //   // });

  //   // dialogRef.afterClosed().subscribe((result: MoveFilesDialogResult) => {
  //   //   if (result && result.confirmed) {
  //   //     this.moveFiles(
  //   //       sourceType,
  //   //       result.dateFrom,
  //   //       result.dateTo,
  //   //       result.moveType
  //   //     );
  //   //   }
  //   // });
  // }
/**
 * Move Files with Dynamic Error Handling
 */
// moveFiles(sourceType: string, dateFrom?: string, dateTo?: string, moveType?: 'folder' | 'file'): void {
//   this.isLoading = true;

//   // Call your API service to move files
//   this.configService.moveFiles(sourceType, dateFrom, dateTo, moveType).subscribe({
//     next: (response) => {
//       this.isLoading = false;
//       this.snackbar.alertSuccess('Files moved successfully');
//       this.refresh(); // Refresh the table if needed
//     },
//     error: (error) => {
//       this.isLoading = false;
      
//       // Extract dynamic error message from backend
//       let errorMessage = 'An error occurred while moving files';
//       let errorCode = '';
      
//       if (error.error) {
//         errorMessage = error.error.message || errorMessage;
//         errorCode = error.error.errorCode || '';
//       }
      
//       // Handle specific error codes but ALWAYS use the backend message
//       switch (errorCode) {
//         case 'DUPLICATE_RECORD_EXISTS':
//           // Show dialog with the exact backend message
//           // this.handleDuplicateFileError(errorMessage, sourceType, dateFrom, dateTo, moveType);
//           break;
//         default:
//           // For all other errors, show the exact backend error message
//           this.snackbar.alertError(errorMessage);
//       }
//     }
//   });
// }




  deactivateFileSource(row: any) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Delete File Source',
        message: `Are you sure you want to delete the file source "${row.sourceType}"? This action cannot be undone.`,
        confirmText: 'Delete',
        cancelText: 'Cancel',
      }
    });
  
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.configService.deleteFileSource(row.id).subscribe({
          next: () => {
            this.snackbar.alertSuccess(`source type "${row.sourceType}" deleted successfully!`);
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