import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { AddTariffComponent } from '../add-tariff/add-tariff.component';
import { MatDialog } from '@angular/material/dialog';
import { SettlementService } from '../../../services/settlement-service';
import { ActivatedRoute, Router } from '@angular/router';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { Subject } from 'rxjs';

@Component({
  selector: 'app-view-tariff',
  standalone: false,
  templateUrl: './view-tariff.component.html',
  styleUrl: './view-tariff.component.sass',
})
export class ViewTariffComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  tariff: any;
  loading = true;

  headerTitle = 'Tariff Details';
  headerSubtitle = 'View tariff configuration';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private settlementService: SettlementService,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      const id = Number(idParam);
      this.loadTariff(id);
    }
  }

  loadTariff(id: number): void {
    this.loading = true;

    this.settlementService.getRateMaintenanceById(id).subscribe({
      next: (res: any) => {
        this.tariff = res?.result?.data?.[0];
        this.buildView(this.tariff);
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  buildView(data: any): void {
    this.leftColumnFields = [
      { label: 'Rate Code', value: data.rateCode },
      { label: 'Range Type', value: data.rangeType },
      { label: 'Subsidiary', value: data.subsidiaryName },
      { label: 'Module Type', value: data.moduleTypeName },
    ];

    this.rightColumnFields = [
      { label: 'Lower Limit', value: data.ranges?.[0]?.lowerLimit },
      { label: 'Upper Limit', value: data.ranges?.[0]?.upperLimit },
      { label: 'Agent Share', value: data.ranges?.[0]?.agentShare ?? '-' },
      { label: 'Bank Share', value: data.ranges?.[0]?.bankShare ?? '-' },
      { label: 'Fixed Share', value: data.ranges?.[0]?.fixedShare ?? '-' },
      { label: 'Created By', value: data.createdBy },
      { label: 'Status', value: data.status ? 'Active' : 'Inactive' },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        onClick: () => this.editTariff()
      }
    ];

    this.tabs = [
      {
        label: 'Ranges',
        icon: 'range-icon.svg',
        data: data.ranges ?? [],
        columns: [
          { label: 'Lower Limit', field: 'lowerLimit' },
          { label: 'Upper Limit', field: 'upperLimit' },
          { label: 'Agent Share', field: 'agentShare' },
          { label: 'Bank Share', field: 'bankShare' },
          { label: 'Fixed Share', field: 'fixedShare' },
        ],
        actions: []
      }
    ];
  }

  back(): void {
    this.router.navigate(['/admin/configurations/settlement/tariff-configs']);
  }

  editTariff(): void {
    if (!this.tariff) return;

    const dialogRef = this.dialog.open(AddTariffComponent, {
      width: '860px',
      maxWidth: '95vw',
      minHeight: '50vh',
      autoFocus: false,
      disableClose: false,
      data: { mode: 'edit', id: this.tariff.id },
    });

    dialogRef.afterClosed().subscribe(() => {
      this.loadTariff(this.tariff.id);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
