import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { SettlementService } from '../../../services/settlement-service';
import { Subject } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { AddTariffComponent } from '../add-tariff/add-tariff.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-view-tariff',
  standalone: false,
  templateUrl: './view-tariff.component.html',
  styleUrl: './view-tariff.component.sass',
})
export class ViewTariffComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  private destroy$ = new Subject<void>();

  tariff: any;
  loading = true;

  headerTitle = 'Rate Maintanance Details';
  headerSubtitle = 'View rate maintanance configuration';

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
  ) { }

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
        this.tariff = res?.data || res;
        console.log('Loaded tariff:', this.tariff);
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
      { label: 'Subsidiary', value: data.subsidiaryName },
      { label: 'Module Type', value: data.moduleTypeName },
    ];

    this.rightColumnFields = [
      { label: 'Range Type', value: data.rangeType },
      { label: 'Created By', value: data.createdBy },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_RATE_MAINTANANCE,
        onClick: () => this.editTariff(),
      }
    ];

    this.tabs = [
  {
    label: 'Ranges',
    icon: 'range_icon.svg',
    data: this.tariff.ranges?.map(r => ({
      lowerLimit: r.lowerLimit,
      upperLimit: r.upperLimit,
      agentShare: r.agentShare ?? '_',
      bankShare: r.bankShare ?? '_',
      fixedShare: r.fixedShare ?? '_'
    })) || [],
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
