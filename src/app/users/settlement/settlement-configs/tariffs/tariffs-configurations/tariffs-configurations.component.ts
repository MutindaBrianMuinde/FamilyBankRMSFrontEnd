import { Component, OnDestroy, OnInit } from "@angular/core";
import { Observable, Subject, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs/operators';
import { MatDialog } from "@angular/material/dialog";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { SettlementService } from "../../../services/settlement-service";
import { MakerCheckerComponent } from "../maker-checker/maker-checker.component";

@Component({
  selector: 'app-tariffs-configurations',
  standalone: false,
  templateUrl: './tariffs-configurations.component.html',
  styleUrl: './tariffs-configurations.component.scss',
})
export class TariffsConfigurationsComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;

  columns = [
    { label: "#", field: "index", width: "5ch" },
    { label: "Rate Code", field: "rateCode", width: "12ch" },
    { label: "Subsidiary", field: "subsidiaryName", width: "14ch" },
    { label: "Module Type", field: "moduleTypeName", width: "14ch" },
    { label: "Range Type", field: "rangeType", width: "12ch" },
    { label: "Status", field: "status", type: "badge" },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      permission: this.permissionsReference.VIEW_RATE_MAINTANANCE,
      onClick: (row: any) => this.viewTariff(row),
    },
    {
      label: "Edit",
      icon: "edit",
      permission: this.permissionsReference.EDIT_RATE_MAINTANANCE,
      onClick: (row: any) => this.editTariff(row),
    },
    {
      label: "Approve",
      icon: "check_circle",
      permission: this.permissionsReference.APPROVE_RATE_MAINTANANCE,
      show: (row: any) => row.status === 'PENDING',
      onClick: (row: any) => this.openMakerCheckerDialog(row, "APPROVE"),
    },
    {
      label: "Reject",
      icon: "cancel",
      permission: this.permissionsReference.REJECT_RATE_MAINTANANCE,
      show: (row: any) => row.status === 'PENDING',
      onClick: (row: any) => this.openMakerCheckerDialog(row, "REJECT"),
    }
  ];

  statusCards = [
    {
      key: 'APPROVED',
      title: 'Approved Rates',
      count: () => this.approvedTariffs.length,
      icon: 'approved.svg',
    },
    {
      key: 'PENDING',
      title: 'Pending Approval',
      count: () => this.pendingTariffs.length,
      icon: 'pending.svg',
    },
    {
      key: 'REJECTED',
      title: 'Rejected Rates',
      count: () => this.rejectedTariffs.length,
      icon: 'rejected.svg',
    },
  ];

  approvalStatusOptions = [
    { id: 'APPROVED', name: 'APPROVED' },
    { id: 'PENDING', name: 'PENDING' },
    { id: 'REJECTED', name: 'REJECTED' },
  ];

  allTariffs: any[] = [];
  approvedTariffs: any[] = [];
  pendingTariffs: any[] = [];
  rejectedTariffs: any[] = [];
  filteredTariffs: any[] = [];

  selectedStatus: 'APPROVED' | 'PENDING' | 'REJECTED' = 'PENDING';

  isLoading = false;
  page = 0;
  size = 10;
  sortBy = 'id';
  direction = 'desc';

  private searchSubject = new Subject<string>();
  private destroy$ = new Subject<void>();

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private settlementService: SettlementService,
    private snackbar: SnackbarService
  ) { }

  ngOnInit(): void {
    this.loadTariffs();
    this.initSearch();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadTariffs(): void {
    this.isLoading = true;

    this.settlementService
      .getAllRateMaintenancesList(this.page, this.size, this.sortBy, this.direction)
      .subscribe({
        next: (res) => {
          this.allTariffs = this.mapRows(res.data || []);
          this.bucketByStatus();
          this.applyStatusFilter(this.selectedStatus);
          this.isLoading = false;
        },
        error: (err) => {
          this.isLoading = false;
          this.snackbar.alertError('Failed to load tariffs: ' + (err.message || ''));
        },
      });
  }

  private bucketByStatus(): void {
    this.approvedTariffs = this.allTariffs.filter(t => t.status === 'VERIFIED');
    this.pendingTariffs = this.allTariffs.filter(t => t.status === 'PENDING');
    this.rejectedTariffs = this.allTariffs.filter(t => t.status === 'REJECTED');
  }

  private mapRows(data: any[]): any[] {
    return data.map((item, i) => ({
      ...item,
      index: i + 1,
      lowerLimit: item.ranges?.[0]?.lowerLimit ?? '—',
      upperLimit: item.ranges?.[0]?.upperLimit ?? '—',
    }));
  }

  onStatusCardClick(status: string): void {
    this.applyStatusFilter(status as 'APPROVED' | 'PENDING' | 'REJECTED');
  }

  applyStatusFilter(status: 'APPROVED' | 'PENDING' | 'REJECTED'): void {
    this.selectedStatus = status;
    switch (status) {
      case 'APPROVED': this.filteredTariffs = [...this.approvedTariffs]; break;
      case 'PENDING': this.filteredTariffs = [...this.pendingTariffs]; break;
      case 'REJECTED': this.filteredTariffs = [...this.rejectedTariffs]; break;
      default: this.filteredTariffs = [...this.allTariffs];
    }
  }

  onSearchTariffs(searchTerm?: string): void {
    if (searchTerm !== undefined) {
      this.searchSubject.next(searchTerm);
    }
  }

  private initSearch(): void {
    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      switchMap(term => {
        this.isLoading = true;
        this.page = 0;

        if (!term?.trim()) {
          return of(null).pipe(tap(() => this.loadTariffs()));
        }

        return this.settlementService.searchAllTariffs({
          page: this.page, size: this.size,
          sortBy: this.sortBy, direction: this.direction,
          searchValue: term.trim(),
        });
      })
    ).subscribe({
      next: (res: any) => {
        if (!res) return;
        this.allTariffs = this.mapRows(res.data || []);
        this.bucketByStatus();
        this.applyStatusFilter(this.selectedStatus);
        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        this.snackbar.alertError(err.error?.message || 'Search failed');
      },
    });
  }

  refresh(): void { this.loadTariffs(); }

  viewTariff(data: any): void {
    this.router.navigate(['admin/configurations/settlement/tariff-configs/view', data.id]);
  }

  editTariff(data: any): void {
    this.router.navigate(['admin/configurations/settlement/tariff-configs/edit', data.id]);
  }

  openMakerCheckerDialog(row: any, actionType: "APPROVE" | "REJECT") {
    const actionLabel =
      actionType === "APPROVE" ? "Approve Rate Maintanance" : "Reject Rate Maintanance";

    const dialogRef = this.dialog.open(MakerCheckerComponent, {
      disableClose: true,
      width: "1000px",
      maxWidth: "90vw",
      panelClass: "app-maker-checker-dialog",
      data: {
        title: actionLabel,
        subtitle: "Review rate maintanance details before confirming action",

        // ✅ Tariff-specific fields
        rateCode: row.rateCode,
        subsidiaryName: row.subsidiaryName,
        moduleTypeName: row.moduleTypeName,
        rangeType: row.rangeType,
        lowerLimit: row.lowerLimit,
        upperLimit: row.upperLimit,
        status: row.status,

        // optional extras (very useful in approvals)
        createdBy: row.createdBy,
        createdAt: row.createdAt,

        preSelectedAction: actionType,

        onConfirm: (decision: "APPROVE" | "REJECT", reason?: string) => {
          let apiCall: Observable<any>;

          if (decision === "APPROVE") {
            apiCall = this.settlementService.verifyRateMaintenance(row.id);
          } else {
            if (!reason?.trim()) {
              this.snackbar.alertError("Rejection reason is required");
              return;
            }
            apiCall = this.settlementService.rejectRateMaintenance(
              row.id,
              reason.trim()
            );
          }

          apiCall.subscribe({
            next: () => {
              this.snackbar.alertSuccess(
                `Tariff "${row.rateCode}" ${decision.toLowerCase()}d successfully`
              );

              // ✅ instant UI update (better than full reload)
              row.status = decision === "APPROVE" ? "APPROVED" : "REJECTED";
              this.bucketByStatus();
              this.applyStatusFilter(this.selectedStatus);

              dialogRef.close();
            },
            error: (err) => {
              const errorMsg =
                err.error?.message ||
                `Failed to ${decision.toLowerCase()} tariff`;
              this.snackbar.alertError(errorMsg);
            },
          });
        },
      },
    });
  }


  addTariff(): void {
    this.router.navigate(['admin/configurations/settlement/tariff-configs/add']);
  }
}