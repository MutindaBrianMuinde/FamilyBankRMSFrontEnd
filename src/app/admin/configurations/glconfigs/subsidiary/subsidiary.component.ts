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
  Roles: any[] = [];
  currentUser: any;
  roleService: any;

 currentPage: number = 0; 
pageSize: number = 10; 
sortField: string 
sortDirection: string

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
      this.Roles = res.subsidiaries; // Adjust based on your API response structure

      if (!!this.Roles) {
        this.isLoading = false;

        this.dataSource = new MatTableDataSource<any>(this.Roles);
        this.dataSource.paginator = this.paginator;
        this.dataSource.sort = this.sort;
      }
    },
    (err) => {
      console.error('Error fetching subsidiaries:', err);
      this.isLoading = false; // Stop loading
      // Handle the error accordingly
    }
  );
}

  hasAccess: boolean;

  // addSubsidiary() {
  //   // this.router.navigate(["/admin/configurations/glconfigs/subsidiary/add"]);
  // this.router.navigate(["/admin/configurations/subsidiary/add"]);
  // }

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

  viewRoleCall(data) {
    // sessionStorage.setItem("viewRolesData", JSON.stringify(data));

    console.log(data);
    this.router.navigate([`/admin/roles/add`], {
      state: {
        function_type: "VIEW",
        data,
      },
    });
  }

  editRoleCall(data) {
    this.router.navigate([`/admin/roles/add`], {
      state: {
        function_type: "UPDATE",
        data,
      },
    });


  }

  deleteRoleCall(data) {
    // sessionStorage.setItem("editRolesData", JSON.stringify(data));
    this.router.navigate([`/admin/roles/add`], {
      state: {
        function_type: "DELETE",
        data
      },
    });
  }

  activateRole(data) {
    if (this.hasAccess) {
      // sessionStorage.setItem("editRolesData", JSON.stringify(data));
      this.router.navigate([`/admin/roles/add`], {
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
    // const dialogRef = this.dialog.open(RoleStatusComponent, dialogConfig);

    // dialogRef.afterClosed().subscribe((result) => {
    //   this.getRoles();
    // });
  }
}
