import { Component, OnInit } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { ServiceService } from 'src/app/users/services/service.service';
import Swal from 'sweetalert2';
import { ActivatedRoute, Router } from '@angular/router';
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
    { label: "Created By", field: "createdBy" },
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

  ngOnInit(): void {
    this.loadAllHTTUMConfig();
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

  updateFilteredHTTUMConfig(): void {
    this.onApprovalStatusFilterChange(this.selectedStatus || null);
  }

  loadAllHTTUMConfig(): void {
    this.isLoading = true;

    const baseParams = (status: string) => {
      let params = new HttpParams()
        .set('status', status)

      return params;
    };

    forkJoin({
      approved: this.httumService.fetchRollback(baseParams('APPROVED')),
      pending: this.httumService.fetchRollback(baseParams('PENDING')),
      pending_delete: this.httumService.fetchRollback(baseParams('PENDING_DELETE')),
    }).subscribe({
      next: ({ approved, pending, pending_delete }) => {
        this.approved = (approved || []);

        this.pending =
          (pending || []);

        this.pendingDeletion =
          (pending_delete || []);

        // Apply current filter AFTER loading all data
        this.updateFilteredHTTUMConfig();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading rollbacks', err);
        this.isLoading = false;
      }
    });
  }

  updateTable(event: number) {
    this.loadAllHTTUMConfig();
  }

  updateSearch(event:any[],status){
    console.log('SEARCH EVENT HIT', event, status);
    this.searchGen(event[0], event[1], event[2], status)
  }

  searchRollbacks(page, size, value: string, status): void {
    this.isLoading = true;

    const baseParams = (status: string) => {
      let params = new HttpParams()
        .set("page", page)
        .set("size", size)
        .set("status", status)
        .set("searchValue", value)

      return params;
    };

    forkJoin({
      approved: this.httumService.fetchRollback(baseParams('APPROVED')),
      pending: this.httumService.fetchRollback(baseParams('PENDING')),
      pending_delete: this.httumService.fetchRollback(baseParams('PENDING_DELETE')),
    }).subscribe({
      next: ({ approved, pending, pending_delete }) => {
        this.approved =
          (approved.entity?.data || []);

        this.pending =
          (pending.entity?.data || []);

        this.pendingDeletion =
          (pending_delete.entity?.data || []);

        // Apply current filter AFTER loading all data
        this.updateFilteredHTTUMConfig();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading rollbacks', err);
        this.isLoading = false;
      }
    });
  }

  searchGen(page, size, value: string, status) {
    const params = new HttpParams()
      .set("page", page)
      .set("size", size)
      .set("status", status)
      .set("searchValue", value)
    this.httumService
      .globalHTTUMConfigSearch(params)
      .subscribe({
        next: (res) => {
          console.log("search data", res.entity.data)
          this.isLoading = false;
          // this.httumDataMap[status] = res.entity.data || [];
        },
      });
  }

  addHTTUMConfig(): void {
    console.log('Navigating to add HTTUM config...');
    this.router.navigate(['/admin/dashboard/httum-config/add']);
  }

  viewHTTUMConfig(row: any) {
    this.dialog.open(ViewHttumConfigComponent, {
      width: '1000px',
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
