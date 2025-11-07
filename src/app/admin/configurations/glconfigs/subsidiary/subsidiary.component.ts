import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, ViewChild } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatMenuTrigger } from "@angular/material/menu";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { UserError } from "../../../../shared/data/error";
import { ConfigshandlerService } from "../services/configshandler.service";
import { AddSubsidiaryComponent } from "./add-subsidiary/add-subsidiary.component";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";

@Component({
  selector: 'app-subsidiary',
  // imports: [],
  templateUrl: './subsidiary.component.html',
  styleUrl: './subsidiary.component.sass',
   standalone: false
})
export class SubsidiaryComponent implements OnInit {
displayedColumns: string[] = [
  "id",
  "subsidiaryName",
  "subsidiaryCode",
  "shortName",
  "actions",
];
  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;
  contextMenu: MatMenuTrigger;
  contextMenuPosition = { x: "0px", y: "0px" };

  selection = new SelectionModel<any>(true, []);
  data: any;
  error: any;
  isLoading: boolean = true;
  Subsidiaries: any[] = [];
  currentUser: any;
  Subsidiarieservice: any;

 currentPage: number = 0; 
pageSize: number = 10; 
sortField: string ="";
sortDirection: string ="asc";

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
     private snackbar: SnackbarService
  ) { }

  ngOnInit(): void {

    // this.currentUser = this.tokenCookieService.getUser().username;

     this.getSubsidiaries(this.currentPage, this.pageSize, this.sortField, this.sortDirection);
  }

  refresh() {
    
     this.getSubsidiaries(this.currentPage, this.pageSize, this.sortField, this.sortDirection);
  }

 getSubsidiaries(page: number, size: number, sortField: string, sortDirection: string) {
  this.configService.getAllSubsidiaries(page, size, sortField, sortDirection).subscribe(
    (res) => {
      this.Subsidiaries = res.content; // Adjust based on your API response structure

      if (!!this.Subsidiaries) {
        this.isLoading = false;

        this.dataSource = new MatTableDataSource<any>(this.Subsidiaries);
        this.dataSource.paginator = this.paginator;
        this.dataSource.sort = this.sort;
      }
    },
    (err) => {
      console.error('Error fetching subsidiaries:', err);
      this.isLoading = false; // Stop loading
      // Handle the error accordingly
      this.snackbar.alertError('Failed to load subsidiaries: ' + err.message);
    }
  );
}

  hasAccess: boolean;


  addSubsidiary() {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;

    const dialogRef = this.dialog.open(AddSubsidiaryComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
        // You can handle any post-dialog actions here
        console.log('Dialog was closed');
        this.refresh(); 
    });
}

  viewsubsidiary(data) {
    // sessionStorage.setItem("viewSubsidiariesData", JSON.stringify(data));

    console.log(data);
    this.router.navigate([`/admin/Subsidiaries/add`], {
      state: {
        function_type: "VIEW",
        data,
      },
    });
  }

  editsubsidiary(data) {
    this.router.navigate([`/admin/Subsidiaries/add`], {
      state: {
        function_type: "UPDATE",
        data,
      },
    });


  }

  deletesubsidiary(data) {
    // sessionStorage.setItem("editSubsidiariesData", JSON.stringify(data));
    this.router.navigate([`/admin/Subsidiaries/add`], {
      state: {
        function_type: "DELETE",
        data
      },
    });
  }

  activateRole(data) {
    if (this.hasAccess) {
      // sessionStorage.setItem("editSubsidiariesData", JSON.stringify(data));
      this.router.navigate([`/admin/Subsidiaries/add`], {
        state: {
          function_type: "ACTIVATE",
          data
        },
      });
    }
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  updateStatus(row) {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = "500px";
    dialogConfig.data = {
      data: row,
    };
    // const dialogRef = this.dialog.open(SubsidiariestatusComponent, dialogConfig);

    // dialogRef.afterClosed().subscribe((result) => {
    //   this.getSubsidiaries();
    // });
  }
}
