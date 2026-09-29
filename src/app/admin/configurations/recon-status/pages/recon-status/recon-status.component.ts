import { Component, OnInit, OnDestroy } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { MatDialog } from "@angular/material/dialog";
import { NotificationToastService as NotificationService } from "src/app/data/services/notification-toast.service";
import { ReconService, StatusCondition, OperationType, ConditionCategory, ReconSearchResult } from "../../recon.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { ModuleTypeOption } from "src/app/shared/components/dynamic-tables/dynamic-tables.component";
import { ModuleTypeHandlerService } from "../../../glconfigs/services/module-type-handler.service";
import { ViewReconStatusComponent } from "../view-recon-status/view-recon-status.component";
import { Subject, Observable } from "rxjs";
import { debounceTime, distinctUntilChanged, switchMap } from "rxjs/operators";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { MakerCheckerComponent } from "src/app/shared/components/maker-checker/maker-checker.component";

interface ModuleType {
  id: number;
  name: string;
}

type ApprovalTab = 'ACTIVE' | 'PENDING' | 'INACTIVE' | 'REJECTED';


@Component({
  selector: 'app-recon-status',
  templateUrl: './recon-status.component.html',
  styleUrls: ['./recon-status.component.scss'],
  standalone: false,
})
export class ReconStatusComponent implements OnInit, OnDestroy {
  protected readonly PermissionsReference = PermissionsReference;
  private searchSubject = new Subject<string>();


  // Four buckets matching backend statuses
  activeStatuses: StatusCondition[] = [];
  pendingStatuses: StatusCondition[] = [];
  inactiveStatuses: StatusCondition[] = [];
  rejectedStatuses: StatusCondition[] = [];
  filteredStatuses: StatusCondition[] = [];


  selectedApprovalStatus: ApprovalTab = 'ACTIVE';



  statusCards = [
    {
      key: 'ACTIVE',
      title: 'Active',
      count: () => this.activeStatuses.length,
      icon: 'approved.svg',
    },
    {
      key: 'PENDING',
      title: 'Pending',
      count: () => this.pendingStatuses.length,
      icon: 'pending.svg',
    },
    {
      key: 'INACTIVE',
      title: 'Inactive',
      count: () => this.inactiveStatuses.length,
      icon: 'pending.svg',
    },
    {
      key: 'REJECTED',
      title: 'Rejected',
      count: () => this.rejectedStatuses.length,
      icon: 'rejected.svg',
    },
  ];



  selectedModuleTypeId: number | null = null;
  isLoading = true;
  currentPage = 0;
  pageSize = 10;



  private readonly baseColumns = [
    { label: "#", field: "index", width: "5ch" },
    { label: "Status Name", field: "statusName" },
    { label: "Module Type", field: "moduleTypeName", width: "10ch" },
    { label: "Priority", field: "priority", width: "5ch" },
    {
      label: "Carried Forward", field: "isCarriedForward", width: "10ch", type: "badge",
      formatter: (row: StatusCondition) => ({
        text: row.isCarriedForward ? "Yes" : "No",
        badgeClass: row.isCarriedForward ? "badge-success" : "badge-warning",
      })
    },
    {
      label: "Manual Matching", field: "hasManualMatching", width: "10ch", type: "badge",
      formatter: (row: StatusCondition) => ({
        text: row.hasManualMatching ? "Yes" : "No",
        badgeClass: row.hasManualMatching ? "badge-info" : "badge-secondary",
      })
    },
  ];

  private requestedByColumn = { label: 'Requested By', field: 'createdBy', width: '12ch' };
  private approvedByColumn = { label: 'Reviewed By', field: 'reviewedBy', width: '12ch' };
  private rejectionReasonColumn = { label: 'Rejection Reason', field: 'reason', width: '20ch' };
  private statusColumn = {
    label: "Status", field: "status", type: "badge",
    formatter: (row: StatusCondition) => ({
      text: row.status ? "Active" : "Inactive",
      badgeClass: row.status ? "badge-success" : "badge-warning",
    })
  };

  columns: any[] = [];
  activeActions: any[] = [];


  getActiveActions() {
    return [
      {
        label: "View", icon: "visibility",
        permission: this.PermissionsReference.VIEW_STATUS_CLASSIFICATION,
        onClick: (row: any) =>
          this.router.navigate(["/admin/configurations/recon-status/recon-configurations/view", row.id]),
      },
      {
        label: "Edit", icon: "edit",
        permission: this.PermissionsReference.EDIT_STATUS_CLASSIFICATION,
        onClick: (row: StatusCondition) => this.editStatusCondition(row),
      },
      {
        label: "Delete", icon: "delete",
        permission: this.PermissionsReference.DELETE_STATUS_CLASSIFICATION,
        color: "warn",

        onClick: (row: StatusCondition) => this.deleteStatusCondition(row),
      },
      {
        label: "Deactivate", icon: "delete_outline",
        permission: this.PermissionsReference.DEACTIVATE_STATUS_CLASSIFICATION,
        color: "warn",
        hidden: (row: StatusCondition) => row.status === 'PENDING_DEACTIVATION',

        onClick: (row: StatusCondition) => this.softDeleteStatus(row),
      },
    ];
  }

  getRejectedActions() {
    return [
      {
        label: "View", icon: "visibility",
        permission: this.PermissionsReference.VIEW_STATUS_CLASSIFICATION,
        onClick: (row: any) =>
          this.router.navigate(["/admin/configurations/recon-status/recon-configurations/view", row.id]),
      },
      {
        label: "Edit", icon: "edit",
        permission: this.PermissionsReference.EDIT_STATUS_CLASSIFICATION,
        onClick: (row: StatusCondition) => this.editStatusCondition(row),
      },
      {
        label: "Delete", icon: "delete",
        permission: this.PermissionsReference.DELETE_STATUS_CLASSIFICATION,
        color: "warn",
        onClick: (row: StatusCondition) => this.deleteStatusCondition(row),
      },
      // No Deactivate here
    ];
  }

  getInactiveActions() {
    return [
      {
        label: "View", icon: "visibility",
        permission: this.PermissionsReference.VIEW_STATUS_CLASSIFICATION,
        onClick: (row: any) =>
          this.router.navigate(["/admin/configurations/recon-status/recon-configurations/view", row.id]),
      },
      {
        label: "Edit", icon: "edit",
        permission: this.PermissionsReference.EDIT_STATUS_CLASSIFICATION,
        onClick: (row: StatusCondition) => this.editStatusCondition(row),
      },
      {
        label: "Delete", icon: "delete",
        permission: this.PermissionsReference.DELETE_STATUS_CLASSIFICATION,
        color: "warn",
        hidden: (row: StatusCondition) => row.status === 'PENDING_DELETION',
        onClick: (row: StatusCondition) => this.deleteStatusCondition(row),
      },
      {
        label: "Restore", icon: "restore",
        permission: this.PermissionsReference.RESTORE_STATUS_CLASSIFICATION,
        onClick: (row: StatusCondition) => this.restoreStatus(row),
      },
    ];
  }
  getPendingActions() {
    return [
      {
        label: "View", icon: "visibility",
        permission: this.PermissionsReference.VIEW_STATUS_CLASSIFICATION,
        onClick: (row: any) =>
          this.router.navigate(["/admin/configurations/recon-status/recon-configurations/view", row.id]),
      },
      {
        label: "Edit", icon: "edit",
        permission: this.PermissionsReference.EDIT_STATUS_CLASSIFICATION,
        onClick: (row: StatusCondition) => this.editStatusCondition(row),
      },

      {
        label: "Review", icon: "fact_check",
        permission: this.PermissionsReference.REVIEW_STATUS_CLASSIFICATION,
        onClick: (row: StatusCondition) => this.openMakerCheckerDialog(row),
      },
    ];
  }

  tableHeaderButtons = [
    { id: "create", label: "Add Status Condition", icon: "add", variant: "gradient" },
  ];

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private reconService: ReconService,
    private notificationService: NotificationService,
    public moduleTypeHandler: ModuleTypeHandlerService,

    private dialog: MatDialog
  ) { }

  ngOnInit(): void {
    this.moduleTypeHandler.loadModuleTypes(
      () => {
        this.loadAllStatuses();
        this.onSearch();
      },
      (err) => {
        this.notificationService.alertError('Failed to load module types');
        this.isLoading = false;
      }
    );
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  get moduleTypes() {
    return this.moduleTypeHandler.moduleTypes;
  }

  get moduleTypeOptions() {
    return this.moduleTypeHandler.moduleTypeOptions;
  }



  loadAllStatuses(): void {
    this.isLoading = true;

    const fetch = (status: string) => this.selectedModuleTypeId
      ? this.reconService.getReconStatusByModuleType(0, 1000, this.selectedModuleTypeId, status)
      : this.reconService.getReconStatusByApprovalStatus(status, 0, 1000);

    fetch('ACTIVE').subscribe(res => {
      this.activeStatuses = this.mapWithIndex(res);
      this.syncTab();
    });

    fetch('PENDING').subscribe(res => {
      this.pendingStatuses = this.mapWithIndex(res);
      this.syncTab();
    });

    fetch('INACTIVE').subscribe(res => {
      this.inactiveStatuses = this.mapWithIndex(res);
      this.syncTab();
    });

    fetch('REJECTED').subscribe(res => {
      this.rejectedStatuses = this.mapWithIndex(res);
      this.syncTab();
      this.isLoading = false;
    });
  }



  private mapWithIndex(data: any[]): StatusCondition[] {
    return (data || []).map((item, index) => ({
      ...item,
      index: index + 1,
      moduleTypeName: this.moduleTypes.find(m => m.id === item.moduleTypeId)?.name
        || item.moduleName   // backend also returns moduleName directly
        || 'Unknown', _tabStatus: item.status || (item.isActive ? 'ACTIVE' : 'INACTIVE'),
    }));
  }


  //tabs switching
  private syncTab(): void {
    this.applyTab(this.selectedApprovalStatus);
  }


  // onStatusCardClick is the ONLY entry point that changes the selected tab
  onStatusCardClick(key: string): void {
    this.selectedApprovalStatus = key as ApprovalTab;
    this.applyTab(this.selectedApprovalStatus);
  }

  private applyTab(tab: ApprovalTab): void {
    this.updateColumnsForStatus(tab);

    switch (tab) {
      case 'ACTIVE':
        this.filteredStatuses = [...this.activeStatuses];
        this.activeActions = this.getActiveActions();
        break;
      case 'PENDING':
        this.filteredStatuses = [...this.pendingStatuses];
        this.activeActions = this.getPendingActions();
        break;
      case 'INACTIVE':
        this.filteredStatuses = [...this.inactiveStatuses];
        this.activeActions = this.getInactiveActions();
        break;
      case 'REJECTED':
        this.filteredStatuses = [...this.rejectedStatuses];
        this.activeActions = this.getRejectedActions();
        break;
      default:
        this.filteredStatuses = [...this.pendingStatuses];
        this.activeActions = this.getPendingActions();
    }
  }




  updateColumnsForStatus(status: ApprovalTab): void {
    switch (status) {
      case 'ACTIVE':
        this.columns = [...this.baseColumns, this.requestedByColumn, this.approvedByColumn, this.statusColumn];
        break;
      case 'PENDING':
        this.columns = [...this.baseColumns, this.requestedByColumn, this.statusColumn];
        break;
      case 'INACTIVE':
        this.columns = [...this.baseColumns, this.requestedByColumn, this.approvedByColumn, this.statusColumn];
        break;
      case 'REJECTED':
        this.columns = [...this.baseColumns, this.requestedByColumn, this.approvedByColumn, this.rejectionReasonColumn, this.statusColumn];
        break;
      default:
        this.columns = [...this.baseColumns, this.requestedByColumn, this.statusColumn];
    }
  }


  private handleError(err: any) {
    this.isLoading = false;
    this.notificationService.alertError(err.error?.message || "Failed to load status conditions");
  }

  onModuleTypeFilterChange(moduleTypeId: number | null): void {
    this.selectedModuleTypeId = moduleTypeId;
    this.loadAllStatuses();
  }



  // openMakerCheckerDialog(row: StatusCondition, actionType: 'APPROVE' | 'REJECT'): void {
  //   const dialogRef = this.dialog.open(MakerCheckerComponent, {
  //     disableClose: true,
  //     width: '1000px',
  //     maxWidth: '90vw',
  //     panelClass: 'app-maker-checker-dialog',
  //     data: {
  //       title: actionType === 'APPROVE' ? 'Approve Status Condition' : 'Reject Status Condition',
  //       subtitle: 'Review details before confirming action',
  //       status: row.status,
  //       preSelectedAction: actionType,
  //       fields: [
  //         { label: 'Status Name', value: row.statusName },
  //         { label: 'Module Type', value: row.moduleTypeName },
  //         { label: 'Priority', value: row.priority },
  //       ],
  //       onConfirm: (decision: 'VERIFIED' | 'REJECTED', reason?: string) => {
  //         // Use actionType from outer scope instead of re-deriving from decision
  //         const isApprove = actionType === 'APPROVE';
  //         const action = isApprove ? 'Approve' : 'Reject';

  //         if (!isApprove && !reason?.trim()) {
  //           this.notificationService.alertError('Rejection reason is required');
  //           return;
  //         }

  //         this.reconService.reviewReconStatus(row.id!, action, row.moduleTypeId, reason).subscribe({
  //           next: () => {
  //             this.notificationService.alertSuccess(
  //               `Status "${row.statusName}" ${isApprove ? 'approved' : 'rejected'} successfully`
  //             );
  //             this.selectedApprovalStatus = isApprove ? 'ACTIVE' : 'REJECTED';
  //             this.loadAllStatuses();
  //             dialogRef.close();
  //           },
  //           error: err => {
  //             this.notificationService.alertError(
  //               err.error?.message || `Failed to ${isApprove ? 'approve' : 'reject'} status`
  //             );
  //           },
  //         });
  //       },
  //     },
  //   });
  // }

  openMakerCheckerDialog(row: StatusCondition): void {
    const dialogRef = this.dialog.open(MakerCheckerComponent, {
      width: "1000px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,

      panelClass: 'app-maker-checker-dialog',

      data: {
        title: 'Status Condition',
        subtitle: 'Choose to approve or reject this request',
        status: row.status,
        // decisionVocabulary omitted -> defaults to 'APPROVE_REJECT', matches onConfirm below
        fields: [
          { label: 'Status Name', value: row.statusName },
          { label: 'Module Type', value: row.moduleTypeName },
          { label: 'Priority', value: row.priority },
        ],

        onConfirm: (decision: 'APPROVE' | 'REJECT' | 'VERIFIED' | 'REJECTED' | 'APPROVED', reason?: string) => {
          const isApprove = decision === 'APPROVE';
          const action = isApprove ? 'Approve' : 'Reject';

          if (!isApprove && !reason?.trim()) {
            this.notificationService.alertError('Rejection reason is required');
            dialogRef.componentInstance.setLoading(false);
            return;
          }

          this.reconService
            .reviewReconStatus(row.id!, action, row.moduleTypeId, reason)
            .subscribe({
              next: () => {
                this.notificationService.alertSuccess(
                  `Status "${row.statusName}" ${isApprove ? 'approved' : 'rejected'} successfully`
                );
                this.selectedApprovalStatus = isApprove ? 'ACTIVE' : 'REJECTED';
                this.loadAllStatuses();
                dialogRef.close();
              },
              error: (err) => {
                this.notificationService.alertError(
                  err.error?.message || `Failed to ${isApprove ? 'approve' : 'reject'} status`
                );
                dialogRef.componentInstance.setLoading(false);
              },
            });
        },
      },
    });
  }


  refresh(): void {
    this.loadAllStatuses();
  }

  onSearch(searchTerm?: string): void {
    if (searchTerm !== undefined) {
      this.searchSubject.next(searchTerm);
      return;
    }
    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      switchMap(term => {
        this.isLoading = true;
        if (!term?.trim()) {
          return new Observable(observer => {
            this.loadAllStatuses();
            observer.complete();
          });
        }
        return this.reconService.search({ searchValue: term.trim(), page: 0, size: this.pageSize });
      })
    ).subscribe({
      next: (result: ReconSearchResult) => {
        if (!result) return;

        const data = this.mapWithIndex(result.data);
        this.activeStatuses = data.filter((d: any) => d._tabStatus === 'ACTIVE');
        this.pendingStatuses = data.filter((d: any) => d._tabStatus === 'PENDING');
        this.inactiveStatuses = data.filter((d: any) => d._tabStatus === 'INACTIVE');
        this.rejectedStatuses = data.filter((d: any) => d._tabStatus === 'REJECTED');
        this.syncTab();
        this.isLoading = false;
      },
      error: err => {
        this.notificationService.alertError(err.error?.message || 'Search failed');
        this.isLoading = false;
      }
    });
  }

  onHeaderButton(id: string): void {
    if (id === "create") {
      this.addStatusCondition();
    }
  }

  addStatusCondition(): void {
    console.log('Navigating to add...');
    this.router.navigate(['add'], { relativeTo: this.route })
      .then(success => console.log('Add navigation successful:', success))
      .catch(error => console.error('Add navigation failed:', error));
  }

  viewStatusCondition(row: StatusCondition): void {
    console.log('View clicked for row:', row);
    this.dialog.open(ViewReconStatusComponent, {
      width: '1000px',
      data: { status: row }
    });
  }

  editStatusCondition(data: StatusCondition): void {
    console.log('Navigating to edit with data:', data);
    this.router.navigate(['edit', data.id], {
      relativeTo: this.route,
      state: { statusCondition: data }
    });
  }


  deleteStatusCondition(data: StatusCondition): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "820px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,

      data: {
        title: "Delete Status Configuration",
        message: `
    Are you sure you want to delete
    "<strong>${data.statusName}</strong>"?
    This will delete the status configuration from the system. Please ensure you
    no longer need this status configuration before proceeding.
  `,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed && data.id) {
        this.reconService.deleteStatusCondition(data.id, data.moduleTypeId).subscribe({
          next: () => {
            this.notificationService.alertSuccess(
              "Status Condition deleted successfully"
            );
            this.refresh();
          },
          error: (err) => {
            this.notificationService.alertError(
              err.error?.message || "Failed to delete Status Condition"
            );
          },
        });
      }
    });
  }

  softDeleteStatus(data: StatusCondition): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "820px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,

      data: {
        title: "Deactivate Status Configuration",
        message: `
    Are you sure you want to deactivate
    "<strong>${data.statusName}</strong>"?
    This will deactivate the status configuration from the system. Please ensure you
    no longer need this status configuration before proceeding.
  `,
        confirmText: "Deactivate",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed && data.id && data.moduleTypeId) {
        this.reconService.deleteStatus(data.id, data.moduleTypeId).subscribe({
          next: () => {
            this.notificationService.alertSuccess("Status Condition deactivated successfully");
            this.refresh();
          },
          error: (err) => {
            this.notificationService.alertError(
              err.error?.message || "Failed to deactivate Status Condition"
            );
          },
        });
      }
    });
  }

  restoreStatus(data: StatusCondition): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "820px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,

      data: {
        title: "Restore Status Configuration",
        message: `
    Are you sure you want to restore
    "<strong>${data.statusName}</strong>"?
    This will restore the status configuration.
  `,
        confirmText: "Restore",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed && data.id && data.moduleTypeId) {
        this.reconService.restoreStatus(data.id, data.moduleTypeId).subscribe({
          next: () => {
            this.notificationService.alertSuccess("Status Condition restored successfully");
            this.refresh();
          },
          error: (err) => {
            this.notificationService.alertError(
              err.error?.message || "Failed to restore Status Condition"
            );
          },
        });
      }
    });
  }

  getPriorityClass(priority: number): string {
    if (priority <= 3) return 'badge-danger';
    if (priority <= 6) return 'badge-warning';
    return 'badge-info';
  }
}