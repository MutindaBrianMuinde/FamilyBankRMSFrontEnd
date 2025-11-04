import { SelectionModel } from "@angular/cdk/collections";
import { Component, Input, OnInit, ViewChild } from "@angular/core";
import { MatLegacyMenuTrigger as MatMenuTrigger } from "@angular/material/legacy-menu";
import { MatLegacyPaginator as MatPaginator } from "@angular/material/legacy-paginator";
import { MatSort } from "@angular/material/sort";
import { MatLegacyTableDataSource as MatTableDataSource } from "@angular/material/legacy-table";
import { BehaviorSubject } from "rxjs";

@Component({
    selector: "app-balances",
    templateUrl: "./balances.component.html",
    styleUrls: ["./balances.component.sass"],
    standalone: false
})
export class BalancesComponent implements OnInit {
  @Input() data: BehaviorSubject<any>;
  // datasource: MatTableDataSource<any>;
  @Input() title: string;
  
  records: any[] = [];
  displayedColumns: string[] = [
    "id",
    "reconType",
    "glAccount",
    "glDescription",
    // "openingBalance",
    "matchedAmount",
    "exceptionsAmount",
    // "otherItemsAmount",
    // "finItemsAmount",
    // "closingBalance",
    "spilloverAmount",
    // "difference",
    "reconDate",
    // "createdDate",
  ];
  datasource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;
  contextMenu: MatMenuTrigger;
  contextMenuPosition = { x: "0px", y: "0px" };

  selection = new SelectionModel<any>(true, []);
  // data: any;
  error: any;
  isLoading: boolean;
  currentUserRole: any;
  noMeetingsAvailable: boolean = true;
  currentUser: any;
  username: string;

  result: any;
  fileString: string;
  reconTypes: any[] = [];
  reconDate: string;
  reconType: string;

  constructor() {}

  ngOnInit(): void {
    this.datasource = new MatTableDataSource<any>([]);
    this.data.subscribe({
      next: (transaction) => {
        console.log("TRANSACTION ", transaction)
        if(transaction.data != null){
          this.datasource = new MatTableDataSource<any>(transaction.data);
          this.datasource.sort = this.sort;
          this.datasource.paginator = this.paginator;

          this.noMeetingsAvailable = false;
        }else{
          this.datasource = new MatTableDataSource<any>([]);
          this.noMeetingsAvailable = true;
        }
      },
    });
  }

  refresh() {}

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.datasource.filter = filterValue.trim().toLowerCase();
    if (this.datasource.paginator) {
      this.datasource.paginator.firstPage();
    }
  }
}
