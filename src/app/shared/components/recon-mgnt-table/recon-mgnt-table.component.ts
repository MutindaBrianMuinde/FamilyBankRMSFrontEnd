import { Component, EventEmitter, Input, OnInit, Output, ViewChild } from '@angular/core';
import { MatMenuTrigger } from '@angular/material/menu';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { BehaviorSubject } from 'rxjs';

@Component({
  selector: 'app-recon-mgnt-table',
  templateUrl: './recon-mgnt-table.component.html',
  styleUrls: ['./recon-mgnt-table.component.sass'],
  standalone: false
})
export class ReconMgntTableComponent implements OnInit {
  @Input() data: BehaviorSubject<any>;
  @Input() title: string;
  @Output("update") update: EventEmitter<void> = new EventEmitter<void>();
  records: any[] = [];
  displayedColumns: string[] = [
    "reconDate",
    "loadingDate",
    "initiatedBy",
    "type",
    "status",
    "isArchived",
    "matchedRecords",
    "exceptionRecords",
  ];
  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;
  contextMenu: MatMenuTrigger;
  contextMenuPosition = { x: "0px", y: "0px" };
  noMeetingsAvailable: boolean;
  constructor() { }
  ngOnInit(): void {
    this.dataSource = new MatTableDataSource<any>([]);
    this.data.subscribe({
      next: (recon) => {
        console.log("Data ", recon)
        if (recon.data != null) {
          this.dataSource = new MatTableDataSource<any>(recon.data);
          this.dataSource.sort = this.sort;
          this.dataSource.paginator = this.paginator;
          this.noMeetingsAvailable = false;
        } else {
          this.dataSource = new MatTableDataSource<any>([]);
          this.noMeetingsAvailable = true;
        }
      },
    });
  }
  refresh() { }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }
}
