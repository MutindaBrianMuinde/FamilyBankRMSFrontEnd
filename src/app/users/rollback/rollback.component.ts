import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ServiceService } from '../services/service.service';
import { AddRollbackComponent } from './add-rollback/add-rollback.component';
import { HttpParams } from '@angular/common/http';

@Component({
  selector: 'app-rollback',
  standalone: false,
  templateUrl: './rollback.component.html',
  styleUrl: './rollback.component.sass'
})
export class RollbackComponent implements OnInit{
  rollbacks: any[] = [];
  isLoading = true;

  columns = [
    { label: "ID", field: "id" },
    { label: "Recon Date", field: "reconDate" },
    { label: "Rollback Date", field: "createdAt" },
    { label: "Initiated By", field: "createdBy" },
    { label: "Gl Account", field: "glMaintenanceId" },
    {
      label: "Status",
      field: "requestStatus",
      type: "badge",
    },
    {
      label: "Rollback Status",
      field: "processingStatus",
      type: "badge",
    },
  ];

  actions = [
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

  constructor(
    private dialog: MatDialog,
    private rollbackService: ServiceService,
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    this.loadRollbacks();
  }

  loadRollbacks(): void {
    this.isLoading = true;

    let params = new HttpParams()
      .set("page", 0)
      .set("size", 10);
    
    // Append sortBy values as array items
    params = params.append("sortBy", "id");
    params = params.append("sortBy", "desc");
    
    this.rollbackService.fetchRollback(params).subscribe({
      next: (res: any) => {
        console.log("Rollbacks loaded:", res);
        this.rollbacks = res.result?.data || [];
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error loading rollbacks:", err);
        this.snackbar.alertError(
          "Failed to load rollbacks: " + err.message
        );
        this.isLoading = false;
      },
    });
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
        this.loadRollbacks();
      }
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
