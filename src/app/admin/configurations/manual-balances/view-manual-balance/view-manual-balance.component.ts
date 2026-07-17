import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { ManualBalanceRecord, ManualBalancesService } from '../../manual-balances.service';

@Component({
  selector: 'app-view-manual-balance',
  standalone: false,
  templateUrl: './view-manual-balance.component.html',
  styleUrls: ['./view-manual-balance.component.sass'],
})
export class ViewManualBalanceComponent implements OnInit {
  protected readonly permissionsReference = PermissionsReference;

  balance!: ManualBalanceRecord;
  loading = true;

  headerTitle = 'Manual Balance Details';
  headerSubtitle = 'View manual balance configuration';

  leftColumnFields: Array<{ label: string; value: string }> = [];
  rightColumnFields: Array<{ label: string; value: string }> = [];
  entityActions: Array<{ label: string; icon: string; permission?: string; onClick: () => void }> = [];
  tabs: ViewTab<any>[] = [];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private manualBalancesService: ManualBalancesService,
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.loadBalance(id);
    }
  }

  loadBalance(id: number): void {
    this.loading = true;
    this.manualBalancesService.getManualBalanceById(id).subscribe({
      next: (balance) => {
        this.balance = balance;
        this.buildView(balance);
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      },
    });
  }

  private buildView(data: ManualBalanceRecord): void {
    const sourceLabel = data.sourceType === 'OTHER' ? data.customSource || 'OTHER' : data.sourceType;

    this.leftColumnFields = [
      { label: 'GL Name', value: data.glName || '-' },
      { label: 'GL Account', value: data.glAccount || '-' },
      { label: 'Branch', value: data.branchName || 'N/A' },
    ];

    this.rightColumnFields = [
      { label: 'Opening Balance', value: String(data.openingBalance ?? 'N/A') },
      { label: 'Closing Balance', value: String(data.closingBalance ?? 'N/A') },
      { label: 'Currency', value: data.currencyName || 'N/A' },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_MANUAL_BALANCE,
        onClick: () => this.editBalance(),
      },
    ];

    this.tabs = [
      {
        label: 'Details',
        icon: 'gl_icon.svg',
        data: [
          {
            moduleType: data.moduleName || '-',
            source: String(sourceLabel).toUpperCase(),
            reconDate: data.reconDate || '-',
            session: data.sessionName || 'N/A',
            requestedBy: data.createdBy || '-',
            approvedBy: data.verifiedBy || '-',
            approvalStatus: data.approvalStatus || '-',
            rejectionReason: data.reason || '-',
          },
        ],
        columns: [
          { label: 'Module Type', field: 'moduleType' },
          { label: 'Source', field: 'source' },
          { label: 'Recon Date', field: 'reconDate' },
          { label: 'Session', field: 'session' },
          { label: 'Requested By', field: 'requestedBy' },
          { label: 'Approved By', field: 'approvedBy' },
          { label: 'Approval Status', field: 'approvalStatus', type: 'badge' },
          { label: 'Rejection Reason', field: 'rejectionReason' },
        ],
      },
    ];
  }

  editBalance(): void {
    this.router.navigate(['/admin/configurations/manual-balances/edit', this.balance.id]);
  }

  back(): void {
    this.router.navigate(['/admin/configurations/manual-balances']);
  }
}
