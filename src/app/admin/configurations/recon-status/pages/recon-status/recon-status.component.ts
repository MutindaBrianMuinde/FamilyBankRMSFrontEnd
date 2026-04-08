import { Component, OnInit, OnDestroy } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { MatDialog } from "@angular/material/dialog";
import { NotificationService } from "src/app/data/services/notification.service";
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

@Component({
  selector: 'app-recon-status',
  templateUrl: './recon-status.component.html',
  styleUrls: ['./recon-status.component.scss'],
  standalone: false,
})
export class ReconStatusComponent implements OnInit, OnDestroy {
  protected readonly PermissionsReference = PermissionsReference;
  private searchSubject = new Subject<string>();

  statusConditions: StatusCondition[] = [];
  originalData: StatusCondition[] = [];
  selectedModuleTypeId: number | null = null;
  isLoading = true;

  currentPage = 0;
  pageSize = 10;

  columns = [
    { label: "#", field: "index", width: "5ch" },
    { label: "Status Name", field: "statusName" },
    // { label: "Reason", field: "reason" },
    {
      label: "Module Type",
      field: "moduleTypeName",
      formatter: (row: StatusCondition) => row.moduleTypeName || "N/A",
      width: "10ch"
    },
    { label: "Priority", field: "priority", width: "5ch" },
    {
      label: "Carried Forward",
      field: "isCarriedForward",
      width: "10ch",
      type: "badge",
      formatter: (row: StatusCondition) => ({
        text: row.isCarriedForward ? "Yes" : "No",
        badgeClass: row.isCarriedForward ? "badge-success" : "badge-warning",
      })
    },
    {
      label: "Manual Matching",
      field: "hasManualMatching",
      width: "10ch",
      type: "badge",
      formatter: (row: StatusCondition) => ({
        text: row.hasManualMatching ? "Yes" : "No",
        badgeClass: row.hasManualMatching ? "badge-info" : "badge-secondary",
      })
    },
    {
      label: "Status",
      field: "status",
      type: "badge",
      formatter: (row: StatusCondition) => ({
        text: row.status ? "Active" : "Inactive",
        badgeClass: row.status ? "badge-success" : "badge-warning",
      })
    },
    // { 
    //   label: "Conditions Count", 
    //   field: "conditionsCount",
    //   formatter: (row: StatusCondition) => row.conditions?.length || 0
    // },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      permission: this.PermissionsReference.VIEW_STATUS_CLASSIFICATION,
      onClick: (row: any) =>
        this.router.navigate([
          "/admin/configurations/recon-status/recon-configurations/view",
          row.id,
        ]),
    },
    {
      label: "Edit",
      icon: "edit",
      permission: this.PermissionsReference.EDIT_STATUS_CLASSIFICATION,
      onClick: (row: StatusCondition) => this.editStatusCondition(row),
    },
    {
      label: "Delete",
      icon: "delete",
      permission: this.PermissionsReference.DELETE_STATUS_CLASSIFICATION,
      color: "warn",
      onClick: (row: StatusCondition) => this.deleteStatusCondition(row),
    },
   {
    label: "Soft Delete",
    icon: "delete",
    permission: this.PermissionsReference.DEACTIVATE_STATUS_CLASSIFICATION,
    color: "warn",
    onClick: (row: StatusCondition) => this.softDeleteStatus(row),
  },
   {
    label: "Restore",
    icon: "restore",
    permission: this.PermissionsReference.RESTORE_STATUS_CLASSIFICATION,
    color: "warn",
    onClick: (row: StatusCondition) => this.restoreStatus(row),
  },
  ];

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
        this.loadStatusConditions();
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

    this.reconService.getReconStatusByApprovalStatus('APPROVED', 0, 1000, this.selectedModuleTypeId ?? undefined)
      .subscribe(res => {
        this.approvedStatuses = this.mapWithIndex(res);
        this.updateFilteredStatuses();
      });

    this.reconService.getReconStatusByApprovalStatus('PENDING_ACTIVATION', 0, 1000, this.selectedModuleTypeId ?? undefined)
      .subscribe(res => {
        this.pendingStatuses = this.mapWithIndex(res);
        this.updateFilteredStatuses();
      });

    this.reconService.getReconStatusByApprovalStatus('REJECTED', 0, 1000, this.selectedModuleTypeId ?? undefined)
      .subscribe(res => {
        this.rejectedStatuses = this.mapWithIndex(res);
        this.updateFilteredStatuses();
        this.isLoading = false;
      });
  }

 

  private handleStatusConditionsResponse(res: any[]) {
    this.statusConditions = res.map(condition => ({
      ...condition,
      moduleTypeName: this.moduleTypes.find(m => m.id === condition.moduleTypeId)?.name || "Unknown",
      conditionsCount: condition.conditions?.length || 0,
      status: condition.status ?? condition.isActive ?? true,
    }));
    this.originalData = [...this.statusConditions];
    this.isLoading = false;
  }


  private handleError(err: any) {
    this.isLoading = false;
    this.notificationService.alertError(err.error?.message || "Failed to load status conditions");
  }

  onModuleTypeFilterChange(moduleTypeId: number | null): void {
    this.selectedModuleTypeId = moduleTypeId;
    this.loadAllStatuses();
  }



openMakerCheckerDialog(row: StatusCondition, actionType: 'APPROVE' | 'REJECT'): void {
    const dialogRef = this.dialog.open(MakerCheckerComponent, {
      disableClose: true,
      width: '1000px',
      maxWidth: '90vw',
      panelClass: 'app-maker-checker-dialog',
      data: {
        title: actionType === 'APPROVE' ? 'Approve Status Condition' : 'Reject Status Condition',
        subtitle: 'Review details before confirming action',
        status: row.status,
        preSelectedAction: actionType,
        fields: [
          { label: 'Status Name',  value: row.statusName },
          { label: 'Module Type',  value: row.moduleTypeName },
          { label: 'Priority',     value: row.priority },
        ],
        onConfirm: (decision: 'APPROVE' | 'REJECT', reason?: string) => {
          // Map to backend expected values
          const action = decision === 'APPROVE' ? 'Approve' : 'Reject';

          if (decision === 'REJECT' && !reason?.trim()) {
            this.notificationService.alertError('Rejection reason is required');
            return;
          }

          this.reconService.reviewReconStatus(row.id!, action, row.moduleTypeId).subscribe({
            next: () => {
              this.notificationService.alertSuccess(
                `Status "${row.statusName}" ${decision.toLowerCase()}d successfully`
              );
              this.selectedApprovalStatus = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
              this.loadAllStatuses();
              dialogRef.close();
            },
            error: err => {
              this.notificationService.alertError(
                err.error?.message || `Failed to ${decision.toLowerCase()} status`
              );
            },
          });
        },
      },
    });
  }


  refresh(): void {
    this.loadStatusConditions();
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
        this.currentPage = 0;

        if (!term?.trim()) {
          return new Observable(observer => {
            this.loadStatusConditions(this.selectedModuleTypeId);
            observer.complete();
          });
        }

        return this.reconService.search({
          searchValue: term.trim(),
          page: this.currentPage,
          size: this.pageSize,
        });
      })
    ).subscribe({
      next: (result: ReconSearchResult) => {
        if (!result) return;
        this.handleStatusConditionsResponse(result.data);
        this.notificationService.alertSuccess(result.message || 'Search completed');
      },
      error: (err) => {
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
      width: "520px",
      data: {
        title: "Delete Status Condition",
        message: `Are you sure you want to delete "${data.statusName}"? This action cannot be undone.`,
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
    width: "520px",
    data: {
      title: "Deactivate Status Condition",
      message: `Are you sure you want to deactivate "${data.statusName}"?`,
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
    width: "520px",
    data: {
      title: "Restore Status Condition",
      message: `Are you sure you want to restore "${data.statusName}"?`,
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