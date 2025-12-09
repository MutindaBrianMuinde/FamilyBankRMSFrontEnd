import { Component, OnInit, ViewChild } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfigshandlerService } from "../services/configshandler.service";
import { AddSubsidiaryComponent } from "./add-subsidiary/add-subsidiary.component";

@Component({
  selector: 'app-subsidiary',
  templateUrl: './subsidiary.component.html',
  styleUrl: './subsidiary.component.sass',
  standalone: false
})
export class SubsidiaryComponent implements OnInit {

  // 🔵 Column definitions for the dynamic table
  columns = [
    { label: 'ID', field: 'id' },
    { label: 'Subsidiary Name', field: 'subsidiaryName' },
    { label: 'Subsidiary Code', field: 'subsidiaryCode' },
    { label: 'Short Name', field: 'shortName' }
  ];

  // 🔵 Actions that appear in the right column
  actions = [
    { label: 'View', onClick: (row: any) => this.viewsubsidiary(row) },
    { label: 'Edit', onClick: (row: any) => this.editsubsidiary(row) },
    { label: 'Delete', onClick: (row: any) => this.deletesubsidiary(row) }
  ];

  Subsidiaries: any[] = [];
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
  ) {}

  ngOnInit(): void {
    this.getSubsidiaries(this.page, this.size, this.sortBy, this.direction);
  }

  refresh() {
    this.getSubsidiaries(this.page, this.size, this.sortBy, this.direction);
  }

  getSubsidiaries(page: number, size: number, sortBy: string, direction: string) {
    this.isLoading = true;

    this.configService.getAllSubsidiaries(page, size, sortBy, direction).subscribe(
      (res) => {
        this.Subsidiaries = res.result?.data || res;
        this.isLoading = false;
      },
      (err) => {
        console.error('Error fetching subsidiaries:', err);
        this.isLoading = false;
        this.snackbar.alertError('Failed to load subsidiaries: ' + err.message);
      }
    );
  }

  // 🔵 Actions mapped to table buttons
  viewsubsidiary(data: any) {
    this.router.navigate([`/admin/Subsidiaries/add`], {
      state: { function_type: "VIEW", data },
    });
  }

  editsubsidiary(data: any) {
    this.router.navigate([`/admin/Subsidiaries/add`], {
      state: { function_type: "UPDATE", data },
    });
  }

  deletesubsidiary(data: any) {
    this.router.navigate([`/admin/Subsidiaries/add`], {
      state: { function_type: "DELETE", data },
    });
  }

  addSubsidiary() {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;

    const dialogRef = this.dialog.open(AddSubsidiaryComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(() => this.refresh());
  }

  applyFilter(event: Event) {
    const query = (event.target as HTMLInputElement).value.toLowerCase();
    this.Subsidiaries = this.Subsidiaries.filter(sub =>
      Object.values(sub).some(v =>
        String(v).toLowerCase().includes(query)
      )
    );
  }
}
