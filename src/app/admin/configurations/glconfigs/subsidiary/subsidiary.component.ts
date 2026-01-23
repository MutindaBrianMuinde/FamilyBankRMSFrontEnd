import { Component, OnInit, ViewChild } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { Router, ActivatedRoute } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfigshandlerService } from "../services/configshandler.service";
import { AddSubsidiaryComponent } from "./add-subsidiary/add-subsidiary.component";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";

@Component({
  selector: "app-subsidiary",
  templateUrl: "./subsidiary.component.html",
  styleUrl: "./subsidiary.component.sass",
  standalone: false,
})
export class SubsidiaryComponent implements OnInit {
  columns = [
    { label: "ID", field: "index" },
    { label: "Subsidiary Name", field: "subsidiaryName" },
    { label: "Subsidiary Code", field: "subsidiaryCode" },
    { label: "Short Name", field: "shortName" },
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
      color: "warn",
      onClick: (row: any) => this.deletesubsidiary(row),
    },
  ];

  subsidiaries: any[] = [];
  originalData: any[] = [];
  isLoading: boolean = true;

  page: number = 0;
  size: number = 10;
  sortBy: string = "";
  direction: string = "asc";

  tableHeaderButtons = [
    { id: "create", label: "Add Subsidiary", icon: "add", variant: "gradient" },
  ];

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private route: ActivatedRoute,
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    console.log('SubsidiaryComponent initialized');
    console.log('Route path:', this.route.routeConfig?.path);
    console.log('Route snapshot:', this.route.snapshot);
    this.getSubsidiaries(this.page, this.size, this.sortBy, this.direction);
  }

  refresh(): void {
    this.getSubsidiaries(this.page, this.size, this.sortBy, this.direction);
  }

  getSubsidiaries(
    page: number,
    size: number,
    sortBy: string,
    direction: string
  ): void {
    this.isLoading = true;

    this.configService
      .getAllSubsidiaries(page, size, sortBy, direction)
      .subscribe({
        next: (res) => {
          this.subsidiaries = res.result?.data || res;
          this.originalData = [...this.subsidiaries];
          this.isLoading = false;
        },
        error: (err) => {
          console.error("Error fetching subsidiaries:", err);
          this.isLoading = false;
          this.snackbar.alertError(
            err.error?.message || "Failed to load subsidiaries"
          );
        }
      });
  }

  applyFilter(event: Event): void {
    const value = (event.target as HTMLInputElement).value.toLowerCase();
    if (!value) {
      this.subsidiaries = [...this.originalData];
      return;
    }
    this.subsidiaries = this.originalData.filter((sub) =>
      sub.subsidiaryName?.toLowerCase().includes(value) ||
      sub.subsidiaryCode?.toLowerCase().includes(value) ||
      sub.shortName?.toLowerCase().includes(value)
    );
  }

  onHeaderButton(id: string): void {
    if (id === "create") {
      this.addSubsidiary();
    }
  }

  addSubsidiary(): void {
    console.log("Navigating to add subsidiary");
    console.log(this.route);
    this.router.navigate(['/admin/configurations/subsidiary/add-subsidiary']);
  }

  viewsubsidiary(data: any): void {
    console.log('View clicked for row:', data);
    if (data.id) {
      this.router.navigate(
        ['/admin/configurations/subsidiary/add-subsidiary'],
        {
          queryParams: { id: data.id, mode: 'view' }
        }
      );
    } else {
      console.error('Row ID is undefined');
      this.snackbar.alertError('Cannot view: Subsidiary ID is missing');
    }
  }

  editsubsidiary(data: any): void {
    console.log('Navigating to edit with data:', data);
    this.router.navigate(
      ['/admin/configurations/subsidiary/add-subsidiary'],
      {
        queryParams: { id: data.id, mode: 'edit' }
      }
    );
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
          next: () => {
            this.snackbar.alertSuccess(
              "Subsidiary deleted successfully"
            );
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
}