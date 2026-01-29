import { Component, OnInit } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { ServiceService } from 'src/app/users/services/service.service';
import Swal from 'sweetalert2';
import { Router } from '@angular/router';
import { ViewHttumComponent } from '../view-httum/view-httum.component';
import { MatDialog } from '@angular/material/dialog';

@Component({
  selector: 'app-httum-records',
  standalone: false,
  templateUrl: './httum-records.component.html',
  styleUrl: './httum-records.component.sass',
})
export class HttumRecordsComponent implements OnInit {
  pendingHTTUM: any[] = [];
  approvedHTTUM: any[] = [];
  pendingDeletionHTTUM: any[] = [];
  isLoading = true;

  pendingColumns = [
    { label: "ID", field: "id" },
    { label: "Module Name", field: "moduleName" },
    { label: "Transaction Category", field: "transactionCategory"},
    { label: "Source Type", field: "sourceType" },
    { label: "Customer Account Column", field: "customerAccountColumn" },
    { label: "Created By", field: "createdBy" },
    { label: "Entry Type", field: "entryType" },
    { label: "Status", field: "approvalStatus" , type: "badge" },
    { label: "Account Type", field: "accountType" },
    { label: "Column", field: "columnName" }
  ];

  approvedColumns = [
    { label: "ID", field: "id" },
    { label: "Module Name", field: "moduleName" },
    { label: "Transaction Category", field: "transactionCategory"},
    { label: "Source Type", field: "sourceType" },
    { label: "Customer Account Column", field: "customerAccountColumn" },
    { label: "Created By", field: "createdBy" },
    { label: "Entry Type", field: "entryType" },
    { label: "Status", field: "approvalStatus" , type: "badge" },
    { label: "Account Type", field: "accountType" },
    { label: "Column", field: "columnName" }
  ];

  pendingDeletionColumns = [
    { label: "ID", field: "id" },
    { label: "Module Name", field: "moduleName" },
    { label: "Transaction Category", field: "transactionCategory"},
    { label: "Source Type", field: "sourceType" },
    { label: "Customer Account Column", field: "customerAccountColumn" },
    { label: "Created By", field: "createdBy" },
    { label: "Entry Type", field: "entryType" },
    { label: "Status", field: "approvalStatus" , type: "badge" },
    { label: "Account Type", field: "accountType" },
    { label: "Column", field: "columnName" }
  ];

  view = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewHTTUMConfig(row)
    },
  ];

  pendingActions = [
    ...this.view,
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: any) => this.editHTTUMConfig(row),
    },
    {
      label: "Approve",
      icon: "check_circle",
      onClick: (row: any) => this.approveHTTTUMConfig(row),
    },
    {
      label: "Delete",
      icon: "delete",
      onClick: (row: any) => this.deleteHTTUMConfig(row),
    },
  ];

  selectedTabIndex: number = 0;

  constructor(
    private router: Router,
    private dialog: MatDialog,
    private httumService: ServiceService,
  ) {}

  ngOnInit(): void {
    this.refresh();
  }

  onTabChange(event: any): void {
    this.selectedTabIndex = event.index;
  }

  private flattenHTTUM(records: any[]): any[] {
    return records.map(record => {
      const firstEntry = record.glEntryConfigs?.[0];

      return {
        parentId: record.id,
        moduleTypeId: record.moduleTypeId,
        moduleName: record.moduleName,
        sourceType: record.sourceType,
        transactionCategory: record.transactionCategory,
        status: record.status,
        approvalStatus: record.approvalStatus,

        // GL entry (single representative row)
        entryType: firstEntry?.entryType || '',
        accountType: firstEntry?.accountType || '',
        amountSource: firstEntry?.amountSource || '',
        percentageValue: firstEntry?.percentageValue ?? null,
        fixedAmount: firstEntry?.fixedAmount ?? null,
        separator: firstEntry?.narrationConfig?.separator || '',
        columnName: firstEntry?.narrationConfig?.columnName || '',
        customText: firstEntry?.narrationConfig?.customText || ''
      };
    });
  }

  loadPendingHTTUM(): void {
    this.isLoading = true;

    let params = new HttpParams()
      .set("status", "PENDING")
    this.httumService.fetchHTTUM(params).subscribe({
      next: (res: any) => {
        console.log("Pending httum loaded:", res);
        const data = res || [];
        this.pendingHTTUM = this.flattenHTTUM(data);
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
      .set("status", "APPROVED")
    this.httumService.fetchHTTUM(params).subscribe({
      next: (res: any) => {
        console.log("Approved httum loaded:", res);
        const data = res || [];
        this.approvedHTTUM = this.flattenHTTUM(data);
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error loading approved httum:", err);
        this.isLoading = false;
      },
    });
  }

  loadPendingDeletionHTTUM(): void {
    this.isLoading = true;

    let params = new HttpParams()
      .set("status", "PENDING_DELETE")
    this.httumService.fetchHTTUM(params).subscribe({
      next: (res: any) => {
        console.log("Pending deletion httum loaded:", res);
        const data = res || [];
        this.pendingDeletionHTTUM = this.flattenHTTUM(data);
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error loading pending deletion httum:", err);
        this.isLoading = false;
      },
    });
  }

  refresh(): void {
    this.loadPendingHTTUM();
    this.loadApprovedHTTUM();
    this.loadPendingDeletionHTTUM();
  }

  addHTTUMConfig(): void {
    console.log('Navigating to add HTTUM config...');
    this.router.navigate(['/admin/dashboard/httum-records/add']);
  }

  viewHTTUMConfig(row: any) {
    // Transform flat object into the format your template expects
    const transformed = {
      ...row,
      glEntryConfigs: [
        {
          entryOrder: row.entryOrder,
          entryType: row.entryType,
          accountType: row.accountType,
          amountSource: row.amountSource,
          percentageValue: row.percentageValue,
          fixedAmount: row.fixedAmount,
          amountColumn: row.amountColumn, 
          narrationConfig: {
            customText: row.customText,
            columnName: row.columnName,
            separator: row.separator,
            textPosition: row.textPosition,
            useColumn: row.useColumn,
            useCustomText: row.useCustomText
          }
        }
      ]
    };

    this.dialog.open(ViewHttumComponent, {
      width: '700px',
      data: { httum: transformed }
    });
  }

  editHTTUMConfig(row: any): void {
    console.log('Edit clicked for row:', row);
    if (row.id) {
      this.router.navigate(['/admin/dashboard/httum-records/edit', row.id], {
        state: { httumConfig: row }
      });
    } else {
      console.error('Row ID is undefined');
    }
  }

  approveHTTTUMConfig(data) {
    console.log('data', data);
    Swal.fire({
      title: 'Approve HTTUM Config',
      text: `Are you sure you want to approve this configuration with id: ${data.parentId}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Approve',
      cancelButtonText: 'Cancel',
    }).then((result) => {
      if (result.isConfirmed) {
        this.httumService.verifyHTTUM(data.parentId).subscribe(
          (response) => {
            console.log('Response:', response.message);
            const approvedInfo = `Approved record: ${data.parentId}, ...`;
            Swal.fire('Approved!', approvedInfo, 'success');
            this.refresh();
          },
          (error) => {
            Swal.fire('Error!', 'Error approving record', 'error');
          }
        );
      }
    });
  }

  deleteHTTUMConfig(data) {
    console.log('data', data);
    Swal.fire({
      title: 'Delete HTTUM Config',
      text: `Are you sure you want to delete this configuration with id: ${data.parentId}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Delete',
      cancelButtonText: 'Cancel',
    }).then((result) => {
      if (result.isConfirmed) {
        this.httumService.deleteHTTUM(data.parentId).subscribe(
          (response) => {
            console.log('Response:', response.message);
            const deletedInfo = `Deleted record: ${data.parentId}, ...`;
            Swal.fire('Deleted!', deletedInfo, 'success');
            this.refresh();
          },
          (error) => {
            Swal.fire('Error!', 'Error deleting record', 'error');
          }
        );
      }
    });
  }
}
