import { Component, OnInit } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { ServiceService } from 'src/app/users/services/service.service';
import Swal from 'sweetalert2';
import { ActivatedRoute, Router } from '@angular/router';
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
    { label: "Status", field: "approvalStatus" , type: "badge" },
    { label: "Created By", field: "createdBy" },
  ];

  approvedColumns = [
    { label: "ID", field: "id" },
    { label: "Module Name", field: "moduleName" },
    { label: "Transaction Category", field: "transactionCategory"},
    { label: "Source Type", field: "sourceType" },
    { label: "Customer Account Column", field: "customerAccountColumn" },
    { label: "Status", field: "approvalStatus" , type: "badge" },
    { label: "Created By", field: "createdBy" },
  ];

  pendingDeletionColumns = [
    { label: "ID", field: "id" },
    { label: "Module Name", field: "moduleName" },
    { label: "Transaction Category", field: "transactionCategory"},
    { label: "Source Type", field: "sourceType" },
    { label: "Customer Account Column", field: "customerAccountColumn" },
    { label: "Status", field: "approvalStatus" , type: "badge" },
    { label: "Created By", field: "createdBy" },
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

  pendingDeleteActions = [
    ...this.view,
    {
      label: "Approve",
      icon: "check_circle",
      onClick: (row: any) => this.approveHTTTUMConfig(row),
    },
  ];

  selectedTabIndex: number = 0;

  constructor(
    private router: Router,
    private dialog: MatDialog,
    private route: ActivatedRoute,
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
      .set("status", "PENDING")
    this.httumService.fetchHTTUMConfig(params).subscribe({
      next: (res: any) => {
        console.log("Pending httum loaded:", res);
        const data = res || [];
        this.pendingHTTUM = data;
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
    this.httumService.fetchHTTUMConfig(params).subscribe({
      next: (res: any) => {
        console.log("Approved httum loaded:", res);
        const data = res || [];
        this.approvedHTTUM = data;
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
    this.httumService.fetchHTTUMConfig(params).subscribe({
      next: (res: any) => {
        console.log("Pending deletion httum loaded:", res);
        const data = res || [];
        this.pendingDeletionHTTUM = data;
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
    this.dialog.open(ViewHttumComponent, {
      width: '700px',
      data: { httum: row }
    });
    console.log('dialog', this.dialog)
  }

  editHTTUMConfig(row: any): void {
    console.log('Edit clicked for row:', row);
    this.router.navigate(['edit', row.id], { 
      relativeTo: this.route,
      state: { httumConfig: row }
    });
  }

  approveHTTTUMConfig(data) {
    console.log('data', data);
    Swal.fire({
      title: 'Approve HTTUM Configuration',
      text: `Are you sure you want to approve this configuration with id: ${data.id}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Approve',
      cancelButtonText: 'Cancel',
    }).then((result) => {
      if (result.isConfirmed) {
        this.httumService.verifyHTTUMConfig(data.id).subscribe(
          (response) => {
            console.log('Response:', response.message);
            const approvedInfo = `Approved record: ${data.id}, ...`;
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
      title: 'Delete HTTUM Configuration',
      text: `Are you sure you want to delete this configuration with id: ${data.id}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Delete',
      cancelButtonText: 'Cancel',
    }).then((result) => {
      if (result.isConfirmed) {
        this.httumService.deleteHTTUMConfig(data.id).subscribe(
          (response) => {
            console.log('Response:', response.message);
            const deletedInfo = `Deleted record: ${data.id}, ...`;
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
