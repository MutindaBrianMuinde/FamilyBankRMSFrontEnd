import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ServiceService } from '../services/service.service';
import { AddRollbackComponent } from './add-rollback/add-rollback.component';
import { HttpParams } from '@angular/common/http';
import { ViewRollbackComponent } from './view-rollback/view-rollback.component';

@Component({
  selector: 'app-rollback',
  standalone: false,
  templateUrl: './rollback.component.html',
  styleUrl: './rollback.component.sass'
})
export class RollbackComponent implements OnInit{
  pendingRollbacks: any[] = [];
  approvedRollbacks: any[] = [];
  rejectedRollbacks: any[] = [];
  isLoading = true;

  pendingColumns = [
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy" },
    { label: "Gl Maintenance", field: "glMaintenanceName" },
    { label: "Pending Reason", field: "reason" },
    { label: "Status", field: "requestStatus", type: "badge" },
    // { label: "Rollback Status", field: "processingStatus", type: "badge" }
  ];

  rejectedColumns = [
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy" },
    { label: "Gl Maintenance", field: "glMaintenanceName" },
    { label: "Rejection Reason", field: "verifierRemarks" },
    { label: "Status", field: "requestStatus", type: "badge" },
    // { label: "Rollback Status", field: "processingStatus", type: "badge" }
  ];

  approvedColumns = [
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy" },
    { label: "Gl Maintenance", field: "glMaintenanceName" },
    { label: "Approval Reason", field: "verifierRemarks" },
    { label: "Status", field: "requestStatus", type: "badge" },
    // { label: "Rollback Status", field: "processingStatus", type: "badge" }
  ];

  actions = [
    {
      label: 'View',
      icon: 'visibility',
      onClick: (row: any) => this.viewRollback(row),
    },
  ];

  pendingActions = [
    ...this.actions,
    {
      label: "Approve",
      icon: "check_circle",
      onClick: (row: any) => this.approveRollback(row),
    },
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: any) => this.editRollback(row),
    },
    {
      label: "Reject",
      icon: "cancel",
      onClick: (row: any) => this.rejectRollback(row),
    },
  ];

  selectedTabIndex: number = 0;

  constructor(
    private dialog: MatDialog,
    private rollbackService: ServiceService,
  ) {}

  ngOnInit(): void {
    this.refresh();
  }

  onTabChange(event: any): void {
    this.selectedTabIndex = event.index;
  }

  private normalizeRollback(row: any): any {
    return {
      ...row,
      glMaintenanceName: Array.isArray(row.glMaintenanceName)
        ? row.glMaintenanceName[0]
        : row.glMaintenanceName
    };
  }

  loadPendingRollbacks(): void {
    this.isLoading = true;

    let params = new HttpParams()
      .set("requestStatus", "PENDING_APPROVAL")
      .set("page", 0)
      .set("size", 10);
    
    // Append sortBy values as array items
    params = params.append("sortBy", "id");
    params = params.append("sortBy", "desc");
    
    this.rollbackService.fetchRollback(params).subscribe({
      next: (res: any) => {
        console.log("Pending rollbacks loaded:", res);
        this.pendingRollbacks = (res.result?.data || []).map(r =>
          this.normalizeRollback(r)
        );
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error loading pending rollbacks:", err);
        this.isLoading = false;
      },
    });
  }

  loadApprovedRollbacks(): void {
    this.isLoading = true;

    let params = new HttpParams()
      .set("requestStatus", "APPROVED")
      .set("page", 0)
      .set("size", 10);
    
    // Append sortBy values as array items
    params = params.append("sortBy", "id");
    params = params.append("sortBy", "desc");
    
    this.rollbackService.fetchRollback(params).subscribe({
      next: (res: any) => {
        console.log("Approved rollbacks loaded:", res);
        this.approvedRollbacks = (res.result?.data || []).map(r =>
          this.normalizeRollback(r)
        );
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error loading approved rollbacks:", err);
        this.isLoading = false;
      },
    });
  }

  loadRejectedRollbacks(): void {
    this.isLoading = true;

    let params = new HttpParams()
      .set("requestStatus", "REJECTED")
      .set("page", 0)
      .set("size", 10);
    
    // Append sortBy values as array items
    params = params.append("sortBy", "id");
    params = params.append("sortBy", "desc");
    
    this.rollbackService.fetchRollback(params).subscribe({
      next: (res: any) => {
        console.log("Rejected rollbacks loaded:", res);
        this.rejectedRollbacks = (res.result?.data || []).map(r =>
          this.normalizeRollback(r)
        );
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error loading rejected rollbacks:", err);
        this.isLoading = false;
      },
    });
  }

  refresh(): void {
    this.loadPendingRollbacks();
    this.loadApprovedRollbacks();
    this.loadRejectedRollbacks();
  }

  openRollbackDialog(
    actionType: 'ADD' | 'UPDATE' | 'APPROVE' | 'REJECT',
    data?: any
  ) {
    const dialogRef = this.dialog.open(AddRollbackComponent, {
      width: '700px',
      autoFocus: true,
      data: { actionType, data },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result === 'success') {
        this.refresh();
      }
    });
  }

  viewRollback(rollback) {
    console.log("Rollback being sent:", rollback);
    const dialogRef = this.dialog.open(ViewRollbackComponent, {
      data: {
        rollback: rollback,
        action: "details",
      },
      width: "1000px",
    });
    dialogRef.afterClosed().subscribe((res) => {
      this.refresh();
    });
  }

  addRollback(): void {
    this.openRollbackDialog("ADD");
  }

  editRollback(data: any): void {
    this.openRollbackDialog("UPDATE", data);
  }

  approveRollback(data: any): void {
    this.openRollbackDialog ("APPROVE", data);
  }

  rejectRollback(data: any): void {
    this.openRollbackDialog("REJECT", data);
  }
}
