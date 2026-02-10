import { Component, OnInit } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { ServiceService } from 'src/app/users/services/service.service';
import Swal from 'sweetalert2';
import { ActivatedRoute, NavigationExtras, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { ViewHttumConfigComponent } from '../view-httum-config/view-httum-config.component';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-httum-config',
  standalone: false,
  templateUrl: './httum-config.component.html',
  styleUrl: './httum-config.component.sass',
})
export class HttumConfigComponent implements OnInit {
  pending: any[] = [];
  approved: any[] = []
  pendingDeletion: any[] = [];
  filteredData: any[] = [];

  isLoading = true;

  statusOptions = [
    { id: 'PENDING', name: 'PENDING' },
    { id: 'APPROVED', name: 'APPROVED' },
    { id: 'PENDING_DELETE', name: 'PENDING_DELETE' },
  ];

  selectedStatus: '' | 'APPROVED' | 'PENDING' | 'PENDING_DELETE' = '';

  baseColumns = [
    { label: "ID", field: "id" },
    { label: "Module Name", field: "moduleName" },
    { label: "Transaction Category", field: "transactionCategory"},
    { label: "Source Type", field: "sourceType" },
    { label: "Customer Account Column", field: "customerAccountColumn" },
    { label: "Created On", field: "createdAt", type: "date" },
    { label: "Status", field: "approvalStatus" , type: "badge" },
  ];

  readonly view = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewHTTUMConfig(row)
    },
  ];

  readonly pendingActions = [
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

  readonly deletingActions = [
    ...this.view,
    {
      label: "Approve",
      icon: "check_circle",
      onClick: (row: any) => this.approveHTTTUMConfig(row),
    },
  ];

  readonly approvedActions = [
    ...this.view,
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: any) => this.editHTTUMConfig(row),
    },
    {
      label: "Delete",
      icon: "delete",
      onClick: (row: any) => this.deleteHTTUMConfig(row),
    },
  ];

  constructor(
    private router: Router,
    private dialog: MatDialog,
    private route: ActivatedRoute,
    private httumService: ServiceService,
  ) {}

  statusCards = [
    {
      key: 'PENDING',
      title: 'Pending',
      count: () => this.pending.length,
      icon: 'pending.svg'
    },
    {
      key: 'APPROVED',
      title: 'Approved',
      count: () => this.approved.length,
      icon: 'approved.svg'
    },
    {
      key: 'PENDING_DELETE',
      title: 'Pending Delete',
      count: () => this.pendingDeletion.length,
      icon: 'rejected.svg'
    }
  ];

  ngOnInit(): void {
    this.loadAllHTTUMConfig();
  }

  onStatusCardClick(status: 'APPROVED' | 'PENDING' | 'PENDING_DELETE') {
    this.onApprovalStatusFilterChange(status);
  }

  private normalizeToArray(data: any): any[] {
    if (!data) return [];              // null, undefined, empty → []
    if (Array.isArray(data)) return data;
    return [data];
  }

  onApprovalStatusFilterChange(statusId: string | null): void {
    this.selectedStatus = statusId as any;

    switch (statusId) {
      case 'APPROVED':
        this.filteredData = [...this.approved];
      break;

      case 'PENDING':
        this.filteredData = [...this.pending];
      break;

      case 'PENDING_DELETE':
        this.filteredData = [...this.pendingDeletion];
      break;

      default:
        // ALL RECORDS
        this.filteredData = [
          ...this.pending,
          ...this.approved,
          ...this.pendingDeletion,
        ];
      break;
    }
  }

  get currentActions(): any[] {
    switch (this.selectedStatus) {
      case 'PENDING':
        return this.pendingActions;

      case 'APPROVED':
        return this.approvedActions;

      case 'PENDING_DELETE':
        return this.deletingActions;

      default:
        // ALL RECORDS
        return this.view;
    }
  }

  loadAllHTTUMConfig(): void {
    this.isLoading = true;

    const baseParams = (status: string) =>
      new HttpParams().set('status', status);

    forkJoin({
      approved: this.httumService.fetchHTTUMConfig(baseParams('APPROVED')),
      pending: this.httumService.fetchHTTUMConfig(baseParams('PENDING')),
      pending_delete: this.httumService.fetchHTTUMConfig(baseParams('PENDING_DELETE')),
    }).subscribe({
      next: ({ approved, pending, pending_delete }) => {
        this.approved = this.normalizeToArray(approved);
        this.pending = this.normalizeToArray(pending);
        this.pendingDeletion = this.normalizeToArray(pending_delete);

        this.selectedStatus = 'PENDING';
        this.onApprovalStatusFilterChange(this.selectedStatus);
        this.isLoading = false;
      },
      error: () => (this.isLoading = false)
    });
  }

  addHTTUMConfig(): void {
    console.log('Navigating to add HTTUM config...');
    this.router.navigate(['/admin/dashboard/httum-config/add']);
  }

  viewHTTUMConfig(row: any) {
    console.log('Navigating to view HTTUM config...', row);
    const navigationExtras: NavigationExtras = {
      queryParams: {
        status: row.approvalStatus,
      }
    };
    console.log('view', navigationExtras)

    this.router.navigate(['/admin/dashboard/httum-config/view', row.id], navigationExtras);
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
    if (data.approvalStatus === 'PENDING_DELETE') {
      Swal.fire({
        title: "Delete HTTUM Configuration",
        text: "Are you sure you want to verify the deletion of the configuration with id: " + data.id + "?",
        icon: 'warning',
        width: '580px',
        showCancelButton: true,
        confirmButtonText: "Verify",
        customClass: {
          title: 'swal-custom-title',
          popup: 'swal-custom-popup',
          confirmButton: 'swal-custom-confirm-button'
        }
      }).then((result) => {
        if (result.isConfirmed) {
          this.httumService.verifyHTTUMConfig(data.id).subscribe(
            (response) => {
              console.log('Response:', response.message);
              const verifiedInfo = `Verified deletion of record: ${data.id}, ...`;
              Swal.fire('Deleted!', verifiedInfo, 'success');
              this.loadAllHTTUMConfig();
            },
            (error) => {
              console.error('Approval error:', error);

              const errorMessage =
                error?.error?.error ||   // backend sends { error: "..." }
                error?.error?.message ||
                'Approval failed';

              Swal.fire(
                'Error!',
                errorMessage,
                'error'
              );
            }
          );
        } else if (result.isDenied) {
          Swal.fire("Not Verified", "", "info");
        }
      });
    } else if (data.approvalStatus === 'PENDING') {
      Swal.fire({
        title: 'Approve HTTUM Configuration',
        text: `Are you sure you want to approve this configuration with id: ${data.id}?`,
        icon: 'warning',
        width: '580px',
        showCancelButton: true,
        confirmButtonText: "Verify",
        customClass: {
          title: 'swal-custom-title',
          popup: 'swal-custom-popup',
          confirmButton: 'swal-custom-confirm-button'
        }
      }).then((result) => {
        if (result.isConfirmed) {
          this.httumService.verifyHTTUMConfig(data.id).subscribe(
            (response) => {
              console.log('Response:', response.message);
                const verifiedInfo = `Approved record: ${data.id}, ...`;
                Swal.fire('Approved!', verifiedInfo, 'success');              
                this.loadAllHTTUMConfig();
            },
            (error) => {
              console.error('Approval error:', error);

              const errorMessage =
                error?.error?.error ||   // backend sends { error: "..." }
                error?.error?.message ||
                'Approval failed';

              Swal.fire(
                'Error!',
                errorMessage,
                'error'
              );
            }
          )
        } else if (result.isDenied) {
          Swal.fire("Not Verified", "", "info");
        }
      });
    }
  }

  deleteHTTUMConfig(data) {
    console.log('data', data);
    Swal.fire({
      title: 'Delete HTTUM Configuration',
      text: `Are you sure you want to delete this configuration with id: ${data.id}?`,
      icon: 'warning',
      width: '580px',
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
            this.loadAllHTTUMConfig();
          },
          (error) => {
            console.error('Approval error:', error);

              const errorMessage =
                error?.error?.error ||   // backend sends { error: "..." }
                error?.error?.message ||
                'Approval failed';

              Swal.fire(
                'Error!',
                errorMessage,
                'error'
              );
          }
        );
      }
    });
  }
}
