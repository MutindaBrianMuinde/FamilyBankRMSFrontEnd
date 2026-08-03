import { SelectionModel } from '@angular/cdk/collections';
import { Component, EventEmitter, Inject, OnInit, Output, ViewChild } from '@angular/core';
import { UntypedFormBuilder } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatMenuTrigger } from '@angular/material/menu';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { takeUntil } from 'rxjs';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { AddAccountComponent } from '../../add-account/add-account.component';
import { RoleService } from "../../../../roles/data/services/role.service";
import { UserError } from "../../../../../shared/data/error";

@Component({
  selector: 'app-roles-lookup',
  templateUrl: './roles-lookup.component.html',
  styleUrls: ['./roles-lookup.component.sass'],
  standalone: false
})
export class RolesLookupComponent extends BaseComponent implements OnInit {
  roles: any;
  isLoading: boolean = true;

  searchText: string = '';
  filteredData: any[] = [];
  @Output() search = new EventEmitter<string>();

  displayedColumns: string[] = ["id", "name", "creationDate"];
  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;
  contextMenu: MatMenuTrigger;
  contextMenuPosition = { x: "0px", y: "0px" };

  columns = [
    { label: 'ID', field: 'id' },
    { label: 'Name', field: 'name' },
    { label: 'Created On', field: 'creationDate', type: "date" }
  ];

  actions = [
    {
      label: 'Select',
      icon: 'check',
      onClick: (row: any) => this.onSelectRow(row)
    }
  ];

  tableHeaderButtons = [
  ];

  onHeaderButton(id: string) {
    switch (id) {
      case "refresh":
        this.refresh();
        break;
      default:
        console.warn("Unhandled header action", id);
    }
  }

  refresh(): void {
    this.fetchAllMeetings();
  }

  selection = new SelectionModel<any>(true, []);

  meetingDetails: any;
  meetingId: any;

  constructor(
    public dialogRef: MatDialogRef<AddAccountComponent>,
    @Inject(MAT_DIALOG_DATA) public data,
    private fb: UntypedFormBuilder,
    private roleService: RoleService
  ) {
    super();
    this.meetingDetails = data.data;

    console.log("Meeting Details", this.meetingDetails);
  }

  ngOnInit(): void {
    this.fetchAllRoles();
  }

  fetchAllRoles() {
    this.isLoading = true;
    const params = {
      status: 1
    }
    this.roleService.getAllActiveRoles(params)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {
          this.roles = res?.roles?.content || [];
          this.dataSource = new MatTableDataSource<any>(this.roles);
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;

          // optional: filter all fields
          this.dataSource.filterPredicate = (data, filter: string) => {
            const lowerFilter = filter.trim().toLowerCase();
            return Object.values(data)
              .some(val => String(val).toLowerCase().includes(lowerFilter));
          };

          this.isLoading = false;
        },
        (err) => {
          console.error(err);
          this.isLoading = false;
        }
      );
  }

  fetchAllMeetings() {
    const params = {
      status: 1
    }
    this.roleService.getAllActiveRoles(params)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {

          this.roles = res.roles;
          console.log("got roles is:", this.roles);
          if (this.roles.length > 0) {
            this.isLoading = false;

            this.dataSource = new MatTableDataSource<any>(this.roles);
            this.dataSource.paginator = this.paginator;
            this.dataSource.sort = this.sort;
          } else {
            this.isLoading = false;
          }
        },
        (err) => {
          throw new UserError(err.message);;
        }
      );
  }

  onSelectRow(data: any) {
    this.dialogRef.close({ event: "close", data: data });
  }


  onNoClick() {
    this.dialogRef.close();
  }

  formatDate(timestamp: number): string {
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  }

  applyFilter(): void {
    const term = this.searchText?.trim().toLowerCase();

    if (!term) {
      this.filteredData = [...this.data];
    } else {
      this.filteredData = this.data.filter(row =>
        Object.values(row).some(value =>
          String(value).toLowerCase().includes(term)
        )
      );
    }
  }

  clearSearch(): void {
    this.searchText = '';
    this.onSearch();
  }

  onSearch(): void {
    const filterValue = this.searchText?.trim().toLowerCase() || '';
    this.dataSource.filter = filterValue;

    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

}
