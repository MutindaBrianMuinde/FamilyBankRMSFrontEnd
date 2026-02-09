import { Component, ViewChild } from '@angular/core';
import { AddMatchingConfigurationComponent } from '../add-matching-configuration/add-matching-configuration.component';
import { Subject, takeUntil } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { MatchingConfigurationsService } from '../matching-configurations.service';

@Component({
  selector: 'app-view-matching-configuration',
  standalone: false,
  templateUrl: './view-matching-configuration.component.html',
  styleUrl: './view-matching-configuration.component.sass'
})
export class ViewMatchingConfigurationComponent {
 private subject = new Subject<void>();
  matchingConfig: any;
  loading = true;

  headerTitle = 'Matching Configuration Details';
  headerSubtitle = 'View matching configuration';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private matchingService: MatchingConfigurationsService,
    private snackbar: SnackbarService,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) this.loadMatchingConfig(Number(idParam));
  }

  loadMatchingConfig(id: number): void {
    this.matchingService.getById(id)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          this.matchingConfig = res;
          this.buildView(res);
          this.loading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load matching config: ' + err.message);
          this.loading = false;
        }
      });
  }

  buildView(data: any): void {
    this.leftColumnFields = [
      { label: 'Config Name', value: data.matchingConfigName },
      { label: 'Module Type ID', value: data.moduleTypeId }
    ];

    this.rightColumnFields = [
      { label: 'Status', value: data.status ? 'Active' : 'Inactive' },
      { label: 'Created By', value: data.createdBy },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        onClick: () => this.editMatchingConfig()
      }
    ];

    this.tabs = [
      {
        label: 'Pair Identifiers',
        icon: 'gl_icon.svg',
        data: data.pairIdentifiers || [],
        columns: [
          { label: 'Source Column', field: 'sourceColumn' },
          { label: 'Destination Column', field: 'destinationColumn' },
          { label: 'Operator', field: 'operator' },
          { label: 'Value', field: 'value' },
          { label: 'Status', field: 'status', type: 'badge' },
        ]
      },
      {
        label: 'Matching Rules',
        icon: 'rules_icon.svg',
        data: data.rules || [],
        columns: [
          { label: 'Rule Name', field: 'matchingRuleName' },
          { label: 'Source Column', field: 'sourceColumn' },
          { label: 'Destination Column', field: 'destinationColumn' },
          { label: 'Operator', field: 'operator' },
          { label: 'Tolerance', field: 'tolerance' },
          { label: 'Priority', field: 'priority' },
          { label: 'Status', field: 'status', type: 'badge' },
        ]
      },
      {
        label: 'Duplicate Keys & Charges',
        icon: 'duplicate_icon.svg',
        data: [data.duplicateKeys || {}],
        columns: [
          { label: 'Source Columns', field: 'sourceColumns', type: 'text' },
          { label: 'Destination Columns', field: 'destinationColumns', type: 'text' },
          { label: 'Charge Identifiers', field: 'chargeIdentifiers', type: 'text' }
        ]
      }
    ];
  }

editMatchingConfig(): void {
  if (!this.matchingConfig) return;

  this.router.navigate([
    '/admin/configurations/matching-configurations/edit',
    this.matchingConfig.id
  ]);
}

  back(): void {
    this.router.navigate(['/admin/configurations/matching-configurations']);
  }

  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }
}
