import { Component, computed, inject } from '@angular/core';
import { DateRangePickerComponent } from 'src/app/shared/components/date-range-picker/date-range-picker.component';
import { MatDialog } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { CardConfig } from 'src/app/core/models/analytics.model';
import { AnalyticsCardBuilderService } from 'src/app/core/service/analytics-card-builder-service/analytics-card-builder.service';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { Subscription } from 'rxjs';
import { CountryService } from 'src/app/shared/services/country-service/country.service';

interface Card {
  title: string;
  count: number;
  icon: string;
}

@Component({
  selector: 'app-reconciliation-dashboard',
  standalone: false,
  templateUrl: './reconciliation-dashboard.component.html',
  styleUrl: './reconciliation-dashboard.component.scss'
})
export class ReconciliationDashboardComponent {
  isLoading = true;
  private subscriptions = new Subscription();
  page = 0;
  size = 10;
  sortBy = "id";
  direction = "asc";
  filterDate: any;
  selectedReconType: string = 'Mobile';
  filteredModuleTypes: string[] = [];
  moduleTypes: String[] = []; 
  selectedModuleType = '';
  selectedSubsidiary: string = '';
  searchText = '';

  cardList: Card[] = [
    { title: 'Total Transactions', count: 11191, icon: 'accounts_icon.svg' },
    { title: 'Matched', count: 10342, icon: 'accounts_icon.svg' },
    { title: 'Exceptions', count: 621, icon: 'accounts_icon.svg' },
    { title: 'Manual Matches', count: 228, icon: 'accounts_icon.svg' }
  ];

  private readonly moduleCards: Record<string, string[]> = {
    default: ['Total Transactions', 'Matched', 'Exceptions', 'Spillovers'],
    Airtime: [
      'Total Transactions', 'Matched', 'Exceptions', 'Manual Validation', 'Manual Verification',
      'Reimbursed', 'Auto Reversal', 'Spillovers', 'Posting File'
    ],
    B2W: [
      'Total Transactions', 'Matched', 'Exceptions', 'Manual Validation', 'Manual Verification',
      'Charges', 'Auto Reversal', 'Other Transactions', 'Incomplete', 'Third-Party Spillovers'
    ],
    B2C_IMT: [
      'Total Transactions', 'Matched', 'Exceptions', 'Web Charges', 'Finacle Charges',
      'Debit', 'Auto Reversal', 'Paid In'
    ]
  };
  allmoduletypes: any;

  constructor(
    private dialog: MatDialog,
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService,
    private countryService: CountryService
  ) {}

  ngOnInit(): void {

  //Uncomment to subscribe to selected subsidiary changes **When implemented** **DON'T DELETE**
    // this.subscriptions.add(
    //   this.countryService.selectedSubsidiary$.subscribe(subsidiary => {
    //     this.selectedSubsidiary = subsidiary;
    //   })
    // );

    this.getModules();
    this.setDefaultCards();
  }

  onReconTypeChange(value: string): void {
    this.selectedReconType = value;
  }

  /** Fetch modules */
  getModules(): void {
    this.isLoading = true;

    this.configService
      .getAllModuleTypes(this.page, this.size, this.sortBy, this.direction)
      .subscribe({
        next: (res: any) => {
          this.allmoduletypes = (res.result?.data || []);
          this.moduleTypes = (res.result?.data || []).map(
            (item: any) => item.moduleName
          );
          console.log('Fetched module types:', this.moduleTypes);
          this.isLoading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load module types');
          this.isLoading = false;
        }
      });
  }

  setDefaultCards(): void {
    this.cardList = this.createCards(this.moduleCards.default);
  }

  onModuleTypeChange(moduleType: string): void {
    this.selectedModuleType = moduleType;
    const module = this.allmoduletypes.find(m => m.moduleName === moduleType);
    if (!module) return
    // const cards = this.moduleCards[moduleType] || this.moduleCards.default;
    // this.cardList = this.createCards(cards);

   const analyticsResponse = module.reconStatuses.map((status: any) => {
      return { status: status.statusName, count: status.id };
   })
   console.log('Analytics Response:', analyticsResponse);
   this.cardBuilder.buildCards(module.reconStatuses, analyticsResponse);
  }

  /** Helper: create card objects with default icon & count */
  private createCards(titles: string[]): Card[] {
    const defaultIcon = 'accounts_icon.svg';
    return titles.map(title => ({ title, count: 0, icon: defaultIcon }));
  }

  private cardBuilder  = inject(AnalyticsCardBuilderService)
  readonly cards = computed<CardConfig[]>(() => this.cardBuilder.cards());

    openDatePicker(){
      this.dialog.open(DateRangePickerComponent, {
        // width: '800px',
        maxHeight: '85vh',
        // data: {
        //   mode: 'single-date'
        // }
      });
      this.dialog.afterAllClosed.subscribe((result: any) => {
        if (result) {
          this.filterDate = result?.date;
        }
    })
}
}
