import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { Subject } from 'rxjs';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { MatDialog } from '@angular/material/dialog';
import { AddCurrencyComponent } from '../add-currency/add-currency.component';
import { MatchingConfigurationsService } from '../../../matching-configurations.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-view-currency',
  templateUrl: './view-currency.component.html',
  styleUrl: './view-currency.component.scss',
  standalone: false,

})
export class ViewCurrencyComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  private subject = new Subject<void>();
  currency!: any;
  loading = true;

  isLoading = true;
  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator, { static: true }) paginator: MatPaginator;
  @ViewChild(MatSort, { static: true }) sort: MatSort;
  @ViewChild("filter", { static: true }) filter: ElementRef;

  glAccounts: any[] = [];
  page = 0;
  size = 10;
  sortBy = "id";
  direction = "desc";

  headerTitle = 'Currency Details';
  headerSubtitle = 'View currency configuration';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private configService: ConfigshandlerService,
    private matchingService: MatchingConfigurationsService,
    private snackbar: SnackbarService,
    private dialog: MatDialog 
  ) { }
  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');

    if (idParam) {
      const id = Number(idParam);
      this.loadCurrency(id);
    }
  }

  loadCurrency(id: number): void {
    this.loading = true;

    this.configService.getCurrencyById(id).subscribe({
      next: (res) => {
        this.currency = res;
        this.buildView(res);
        this.getGlAccounts();
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  getGlAccounts(): void {
    if (!this.currency?.id) {
      return;
    }

    this.isLoading = true;

    this.matchingService
      .getAllGlMaintenances(0, 1000, 'id', 'desc')
      .subscribe({
        next: (res: any) => {

          // Get the array from the paginated response
          const allAccounts = res?.result?.data ?? [];

          // Filter GL Accounts that contain this currency
          this.glAccounts = allAccounts.filter((account: any) =>
            Array.isArray(account.currencyIds) &&
            account.currencyIds.includes(this.currency.id)
          );

          // Update the tab
          const glAccountTab = this.tabs.find(
            tab => tab.label === 'GL Accounts'
          );

          if (glAccountTab) {
            glAccountTab.data = this.glAccounts;

            if (this.viewDetailsComponent) {
              this.viewDetailsComponent.applyFilter();
            }
          }

          this.isLoading = false;
        },
        error: (err) => {
          this.snackbar.alertError(
            'Failed to load GL Accounts: ' + err.message
          );
          this.isLoading = false;
        }
      });
  }

  formatReconDateTime(dateTimeString: string): string {
    if (!dateTimeString) return '-';
    
    try {
      // Handle format like "2026-03-19 10:33:49"
      const date = new Date(dateTimeString);
      if (!isNaN(date.getTime())) {
        const year = date.getFullYear();
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const day = date.getDate().toString().padStart(2, '0');
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        return `${year}-${month}-${day}`;
      }
      
      // Fallback to string parsing
      const parts = dateTimeString.split(' ');
      if (parts.length === 2) {
        const datePart = parts[0];
        const timePart = parts[1].substring(0, 5);
        return `${datePart}, ${timePart}`;
      }
      return dateTimeString;
    } catch (e) {
      return dateTimeString;
    }
  }

  buildView(data: any): void {
    this.leftColumnFields = [
      { label: 'Currency Name', value: data.currencyName },
      { label: 'Currency code', value: data.currencyCode },
      { label: 'Status', value: data.status ? 'Active' : 'Inactive' },
    ];

    this.rightColumnFields = [
      { label: 'Created By', value: data.createdBy },
      { label: 'Created On', value: this.formatReconDateTime(data.createdAt) },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_CURRENCY,
        onClick: () => this.editCurrency()
      }
    ];

    this.tabs = [
      {
        label: 'GL Accounts',
        icon: 'gl_icon.svg',
        data: this.glAccounts ?? [],
        columns: [
          { label: 'Gl Account', field: 'glName' },
          { label: 'Gl Number', field: 'glNumber' },
          // { label: 'Statement Account Number', field: 'statementAccountNumber' },
          { label: 'Status', field: 'status', type: 'badge' }
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_GL_MAINTENANCE,
            onClick: (row: any) => this.router.navigate(["/admin/configurations/gl-maintenance/view", row.id]),
          }
        ]
      },
    ];
  }

  back(): void {
    this.router.navigate(['/admin/configurations/glconfigs/currency']);
  }

  editCurrency(): void {
    if (!this.currency) return;

    const dialogRef = this.dialog.open(AddCurrencyComponent, {
      width: "860px",
      maxWidth: "95vw",
      minHeight: "50vh",
      autoFocus: false,
      disableClose: false,
      data: { mode: 'update', row: this.currency },
    });

    dialogRef.afterClosed().subscribe(() => {
      this.loadCurrency(this.currency.id);
    });
  }

  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }
}