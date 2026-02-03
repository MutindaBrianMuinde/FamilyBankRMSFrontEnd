import { Component, OnInit } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { ServiceService } from 'src/app/users/services/service.service';
import Swal from 'sweetalert2';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { ViewHttumConfigComponent } from '../view-httum-config/view-httum-config.component';
import { BehaviorSubject } from 'rxjs';

@Component({
  selector: 'app-httum-config',
  standalone: false,
  templateUrl: './httum-config.component.html',
  styleUrl: './httum-config.component.sass',
})
export class HttumConfigComponent implements OnInit {
  httumDataMap: Record<string, any[]> = {
    PENDING: [],
    APPROVED: [],
    PENDING_DELETE: []
  };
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

  deletingActions = [
    ...this.view,
    {
      label: "Approve",
      icon: "check_circle",
      onClick: (row: any) => this.approveHTTTUMConfig(row),
    },
  ];

  approvedActions = [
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

  loadHTTUMByStatus(status: string): void {
    this.isLoading = true;

    const params = new HttpParams().set('status', status);

    this.httumService.fetchHTTUMConfig(params).subscribe({
      next: (res: any) => {
        this.httumDataMap[status] = res || [];
        this.isLoading = false;
      },
      error: (err) => {
        console.error(`Error loading ${status} httum:`, err);
        this.isLoading = false;
      }
    });
  }

  // loadPendingHTTUM(): void {
  //   this.isLoading = true;

  //   let params = new HttpParams()
  //     .set("status", "PENDING")
  //   this.httumService.fetchHTTUMConfig(params).subscribe({
  //     next: (res: any) => {
  //       console.log("Pending httum loaded:", res);
  //       const data = res || [];
  //       this.pendingHTTUM = data;
  //       this.isLoading = false;
  //     },
  //     error: (err) => {
  //       console.error("Error loading pending httum:", err);
  //       this.isLoading = false;
  //     },
  //   });
  // }

  // loadApprovedHTTUM(): void {
  //   this.isLoading = true;

  //   let params = new HttpParams()
  //     .set("status", "APPROVED")
  //   this.httumService.fetchHTTUMConfig(params).subscribe({
  //     next: (res: any) => {
  //       console.log("Approved httum loaded:", res);
  //       const data = res || [];
  //       this.approvedHTTUM = data;
  //       this.isLoading = false;
  //     },
  //     error: (err) => {
  //       console.error("Error loading approved httum:", err);
  //       this.isLoading = false;
  //     },
  //   });
  // }

  // loadPendingDeletionHTTUM(): void {
  //   this.isLoading = true;

  //   let params = new HttpParams()
  //     .set("status", "PENDING_DELETE")
  //   this.httumService.fetchHTTUMConfig(params).subscribe({
  //     next: (res: any) => {
  //       console.log("Pending deletion httum loaded:", res);
  //       const data = res || [];
  //       this.pendingDeletionHTTUM = data;
  //       this.isLoading = false;
  //     },
  //     error: (err) => {
  //       console.error("Error loading pending deletion httum:", err);
  //       this.isLoading = false;
  //     },
  //   });
  // }

  refresh(): void {
    Object.keys(this.httumDataMap).forEach(status =>
      this.loadHTTUMByStatus(status)
    );
  }

  updateSearch(event:any[],status){
    console.log('SEARCH EVENT HIT', event, status);
    this.searchGen(event[0], event[1], event[2], status)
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
          this.httumDataMap[status] = res.entity.data || [];
        },
      });
  }

  addHTTUMConfig(): void {
    console.log('Navigating to add HTTUM config...');
    this.router.navigate(['/admin/dashboard/httum-config/add']);
  }

  viewHTTUMConfig(row: any) {
    this.dialog.open(ViewHttumConfigComponent, {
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
              this.refresh();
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
                this.refresh();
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
            this.refresh();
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
