import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { HttpParams } from '@angular/common/http';
import { ServiceService } from 'src/app/users/services/service.service';
import { HttumViewRecordsComponent } from '../httum-view-records/httum-view-records.component';

@Component({
  selector: 'app-httum-records',
  standalone: false,
  templateUrl: './httum-records.component.html',
  styleUrl: './httum-records.component.sass',
})
export class HttumRecordsComponent implements OnInit {
  pendingHTTUM: any[] = [];
  approvedHTTUM: any[] = [];
  postedHTTUM: any[] = [];
  failedHTTUM: any[] = [];
  isLoading = true;

  pendingRecords = 0;
  approvedRecords = 0;
  postedRecords = 0;
  failedRecords = 0;

  pendingColumns = [
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy" },
    { label: "Gl Maintenance", field: "glMaintenanceName" },
    { label: "Pending Reason", field: "reason" },
    { label: "Status", field: "requestStatus", type: "badge" },
    { label: "Rollback Status", field: "processingStatus", type: "badge" }
  ];

  postedColumns = [
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy" },
    { label: "Gl Maintenance", field: "glMaintenanceName" },
    { label: "Rejection Reason", field: "verifierRemarks" },
    { label: "Status", field: "requestStatus", type: "badge" },
    { label: "Rollback Status", field: "processingStatus", type: "badge" }
  ];

  approvedColumns = [
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy" },
    { label: "Gl Maintenance", field: "glMaintenanceName" },
    { label: "Approval Reason", field: "verifierRemarks" },
    { label: "Status", field: "requestStatus", type: "badge" },
    { label: "Rollback Status", field: "processingStatus", type: "badge" }
  ];

  failedColumns = [
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy" },
    { label: "Gl Maintenance", field: "glMaintenanceName" },
    { label: "Approval Reason", field: "verifierRemarks" },
    { label: "Status", field: "requestStatus", type: "badge" },
    { label: "Rollback Status", field: "processingStatus", type: "badge" }
  ];

  actions = [
    {
      label: 'View',
      icon: 'visibility',
      onClick: (row: any) => this.viewRollback(row),
    },
  ];

  // pendingActions = [
  //   ...this.actions,
  //   {
  //     label: "Approve",
  //     icon: "check_circle",
  //     onClick: (row: any) => this.approveRollback(row),
  //   },
  //   {
  //     label: "Edit",
  //     icon: "edit",
  //     onClick: (row: any) => this.editRollback(row),
  //   },
  //   {
  //     label: "Reject",
  //     icon: "cancel",
  //     onClick: (row: any) => this.rejectRollback(row),
  //   },
  // ];

  selectedTabIndex: number = 0;

  constructor(
    private dialog: MatDialog,
    private httumService: ServiceService,
  ) {}

  ngOnInit(): void {
    this.refresh();
  }

  onTabChange(event: any): void {
    this.selectedTabIndex = event.index;
  }

  loadPendingHTTUM(): void {
    this.isLoading = true;

    let params = new HttpParams()
      .set("page", 0)
      .set("size", 10);
    
    // Append sortBy values as array items
    params = params.append("sortBy", "id");
    params = params.append("sortBy", "desc");
    
    this.httumService.fetchHTTUM(params).subscribe({
      next: (res: any) => {
        console.log("Pending httum loaded:", res);
        this.pendingHTTUM = res.result?.data || [];
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error loading pending httum:", err);
        this.isLoading = false;
      },
    });
  }

  loadApprovedHTTUM(): void {
    this.isLoading = true;

    let params = new HttpParams()
      .set("page", 0)
      .set("size", 10);
    
    // Append sortBy values as array items
    params = params.append("sortBy", "id");
    params = params.append("sortBy", "desc");
    
    this.httumService.fetchHTTUM(params).subscribe({
      next: (res: any) => {
        console.log("Approved httum loaded:", res);
        this.approvedHTTUM = res.result?.data || [];
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error loading approved httum:", err);
        this.isLoading = false;
      },
    });
  }

  loadFailedHTTUM(): void {
    this.isLoading = true;

    let params = new HttpParams()
      .set("page", 0)
      .set("size", 10);
    
    // Append sortBy values as array items
    params = params.append("sortBy", "id");
    params = params.append("sortBy", "desc");
    
    this.httumService.fetchHTTUM(params).subscribe({
      next: (res: any) => {
        console.log("Failed httum loaded:", res);
        this.failedHTTUM = res.result?.data || [];
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error loading failed httum:", err);
        this.isLoading = false;
      },
    });
  }

  loadPostedHTTUM(): void {
    this.isLoading = true;

    let params = new HttpParams()
      .set("page", 0)
      .set("size", 10);
    
    // Append sortBy values as array items
    params = params.append("sortBy", "id");
    params = params.append("sortBy", "desc");
    
    this.httumService.fetchHTTUM(params).subscribe({
      next: (res: any) => {
        console.log("Posted httum loaded:", res);
        this.postedHTTUM = res.result?.data || [];
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error loading posted httum:", err);
        this.isLoading = false;
      },
    });
  }

  refresh(): void {
    this.loadPendingHTTUM();
    this.loadApprovedHTTUM();
    this.loadFailedHTTUM();
    this.loadPostedHTTUM();
  }

  // openRollbackDialog(
  //   actionType: 'ADD' | 'UPDATE' | 'APPROVE' | 'REJECT',
  //   data?: any
  // ) {
  //   const dialogRef = this.dialog.open(AddRollbackComponent, {
  //     width: '700px',
  //     autoFocus: true,
  //     data: { actionType, data },
  //   });

  //   dialogRef.afterClosed().subscribe((result) => {
  //     if (result === 'success') {
  //       this.refresh();
  //     }
  //   });
  // }

  viewRollback(row) {
    console.log("HTTUM being sent:", row);
    const dialogRef = this.dialog.open(HttumViewRecordsComponent, {
      data: {
        row: row,
        action: "details",
      },
      width: "700px",
    });
    dialogRef.afterClosed().subscribe((res) => {
      this.refresh();
    });
  }

  // addRollback(): void {
  //   this.openRollbackDialog("ADD");
  // }

  // editRollback(data: any): void {
  //   this.openRollbackDialog("UPDATE", data);
  // }

  // approveRollback(data: any): void {
  //   this.openRollbackDialog ("APPROVE", data);
  // }

  // rejectRollback(data: any): void {
  //   this.openRollbackDialog("REJECT", data);
  // }
}
