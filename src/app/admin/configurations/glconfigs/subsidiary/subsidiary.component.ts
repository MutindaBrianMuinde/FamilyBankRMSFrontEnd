import { Component, Input, OnInit, ViewChild } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfigshandlerService } from "../services/configshandler.service";
import { AddSubsidiaryComponent } from "./add-subsidiary/add-subsidiary.component";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { ViewSubsidiaryComponent } from "./view-subsidiary/view-subsidiary.component";
import { Rows } from "lucide-angular";

export interface TableColumn {
  label: string;
  field: string;
  type?: 'badge' | 'date';
  extraField?: string;
  width?: string;    
  maxChars?: number;  
}

@Component({
  selector: "app-subsidiary",
  templateUrl: "./subsidiary.component.html",
  styleUrl: "./subsidiary.component.sass",
  standalone: false,
})
export class SubsidiaryComponent implements OnInit {
  columns = [
    { label: "ID", field: "index",  width: "5ch" },
    { label: "Subsidiary Name", field: "subsidiaryName", width: "15ch" },
    { label: "Subsidiary Code", field: "subsidiaryCode", width: "7ch" },
    { label: "Short Name", field: "shortName", width: "7ch" },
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
      onClick: (row: any) => this.viewsubsidiary(row),
    },
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: any) => this.editsubsidiary(row),
    },
    {
      label: "Delete",
      icon: "delete",
      onClick: (row: any) => this.deletesubsidiary(row),
    },
  ];

  subsidiaries: any[] = [];
  isLoading: boolean = true;

  page: number = 0;
  size: number = 10;
  sortBy: string = "";
  direction: string = "asc";

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService
  ) { }

  ngOnInit(): void {
    this.getSubsidiaries(this.page, this.size, this.sortBy, this.direction);
  }

  refresh() {
    this.getSubsidiaries(this.page, this.size, this.sortBy, this.direction);
  }

 getSubsidiaries(
  page: number,
  size: number,
  sortBy: string,
  direction: string
) {
  this.isLoading = true;

  this.configService
    .getAllSubsidiaries(page, size, sortBy, direction)
    .subscribe(
      (res) => {
        const allSubs = res.result?.data || res;
        this.subsidiaries = allSubs.filter(sub => sub.status === true);

        this.isLoading = false;
      },
      (err) => {
        console.error("Error fetching subsidiaries:", err);
        this.isLoading = false;
        this.snackbar.alertError(
          "Failed to load subsidiaries: " + err.message
        );
      }
    );
}

  viewsubsidiary(data: any) {
    this.router.navigate([
      '/admin/configurations/view-subsidiary',
      data.id
    ]);
  }

  editsubsidiary(data: any) {
    this.openSubsidiaryDialog("update", data);
  }

  deletesubsidiary(data: any): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "520px",
      data: {
        title: "Delete Subsidiary",
        message: `Are you sure you want to delete "${data.subsidiaryName}"? This action cannot be undone.`,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed && data.id) {
        this.configService.deleteSub(data.id).subscribe({
          next: (response) => {
            this.snackbar.alertSuccess(response.message);
            this.refresh();
          },
          error: (err) => {
            this.snackbar.alertError(
              err.error?.message || "Failed to delete Subsidiary"
            );
          },
        });
      }
    });
  }

  addSubsidiary() {
    this.openSubsidiaryDialog("add");
  }

  private openSubsidiaryDialog(
    mode: "add" | "view" | "update" | "delete",
    data?: any
  ) {
    const dialogRef = this.dialog.open(AddSubsidiaryComponent, {
      width: "860px",
      maxWidth: "95vw",
      minHeight: "50vh",
      panelClass: ["clean-dialog", "top-aligned-dialog"],
      autoFocus: false,
      disableClose: false,
      data: { mode, row: data },
    });

    dialogRef.afterClosed().subscribe(() => this.refresh());
  }

  applyFilter(event: Event) {
    const query = (event.target as HTMLInputElement).value.toLowerCase();
    this.subsidiaries = this.subsidiaries.filter((sub) =>
      Object.values(sub).some((v) => String(v).toLowerCase().includes(query))
    );
  }
}
