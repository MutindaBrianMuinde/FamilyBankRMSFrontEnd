import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ServiceService } from '../services/service.service';
import { AddRollbackComponent } from './add-rollback/add-rollback.component';
import { HttpParams } from '@angular/common/module.d-CnjH8Dlt';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';

@Component({
  selector: 'app-rollback',
  standalone: false,
  templateUrl: './rollback.component.html',
  styleUrl: './rollback.component.sass'
})
export class RollbackComponent implements OnInit{
  rollbacks: any[] = [];
  isLoading = true;

  /* TABLE COLUMNS */
  columns = [
    { label: "ID", field: "id" },
    { label: "Recon Date", field: "reconDate" },
    { label: "Reason", field: "reason" },
    { label: "Module Name", field: "currencyName" },
    {
      label: "Status",
      field: "status",
      type: "badge",
    },
  ];

  /* ACTIONS (UNCHANGED LOGIC) */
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
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    this.loadGLMaintanance();
    this.loadRollbacks();
  }

  loadRollbacks(): void {
    this.isLoading = true;

    const params = new HttpParams()
      .set("pageIndex", "0")
      .set("pageSize", "100")
      .set("sortField", "")
      .set("sortOrder", "asc");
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

  /* DIALOG HANDLERS */
  openRollbackDialog(
    actionType: 'ADD' | 'UPDATE' | 'APPROVE' | 'REJECT',
    data?: any
  ) {
    const dialogRef = this.dialog.open(AddRollbackComponent, {
      width: '600px',
      autoFocus: true,
      data: { actionType, data, glAccounts: this.glMaintananceAccounts },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result === 'success') {
        this.loadRollbacks();
      }
    });
  }

  // Store GL accounts when fetched
  glMaintananceAccounts: any[] = [];

  loadGLMaintanance(): void {
    this.isLoading = true;
    this.configService.getAllGLAccounts().subscribe({
      next: (res) => {
        this.glMaintananceAccounts = res.result?.data || [];
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error fetching GL accounts:', err);
        this.isLoading = false;
      },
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
