import { HttpParams } from '@angular/common/http';
import { Component, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { ViewTab, ViewDetailsComponent } from 'src/app/shared/components/view-details/view-details.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ServiceService } from 'src/app/users/services/service.service';

@Component({
  selector: 'app-view-httum-config',
  standalone: false,
  templateUrl: './view-httum-config.component.html',
  styleUrl: './view-httum-config.component.sass',
})
export class ViewHttumConfigComponent {
  private subject = new Subject<void>();
  
  httumConfig: any;
  loading = true;
  
  headerTitle = 'HTTUM Configuration Details';
  headerSubtitle = 'View HTTUM configuration';
  
  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];
  
  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;
  
  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private httumService: ServiceService,
    private snackbar: SnackbarService
  ) { }
  
  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    const statusParam = this.route.snapshot.queryParamMap.get('status');
    console.log('Received route params - id:', idParam, 'status:', statusParam);
    if (!idParam) return;
  
    const id = Number(idParam);
    this.loading = true;
  
    const params = new HttpParams()
      .set("status", statusParam)
    this.httumService.fetchHTTUMConfig(params).pipe(takeUntil(this.subject)).subscribe({
      next: (res) => {
        const httumConfigs = res || [];
        const httumConfig = httumConfigs.find(h => h.id === id);
  
        if (!httumConfig) {
          this.snackbar.alertError('HTTUM Configuration not found');
          this.loading = false;
          return;
        }
  
        this.httumConfig = httumConfig;
        this.buildView(httumConfig);
        this.loading = false;
      },
      error: (err) => {
        this.snackbar.alertError('Failed to load HTTUM configurations');
        this.loading = false;
      }
    });
  }
  
  loadStatusClassification(id: number) {
      this.httumService.fetchHTTUMConfigById(id).pipe(takeUntil(this.subject)).subscribe({
        next: (res) => {
          this.httumConfig = res;
          this.buildView(res);
          this.loading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load HTTUM Configuration');
          this.loading = false;
        }
      });
    }
  
    formatDotNetDate(dateArray: number[]): string {
      if (!dateArray || dateArray.length < 3) return '';
      const [year, month, day] = dateArray;
      const jsDate = new Date(year, month - 1, day);
      return `${jsDate.getDate().toString().padStart(2, '0')}/` +
        `${(jsDate.getMonth() + 1).toString().padStart(2, '0')}/` +
        `${jsDate.getFullYear()}`;
    }
  
    buildView(data: any) {
      this.leftColumnFields = [
        { label: 'Module Name', value: data.moduleName },
        { label: 'Transaction Category', value: data.transactionCategory },
        { label: 'Source Type', value: data.sourceType },
      ];
  
      this.rightColumnFields = [
        { label: 'Customer Account Column', value: data.customerAccountColumn },
        { label: 'Status', value: data.approvalStatus },
        { label: 'Created On', value: this.formatDotNetDate(data.createdAt) },
      ];
  
      this.entityActions = [
        {
          label: 'Edit',
          icon: 'edit.svg',
          onClick: () => this.editHttumConfig()
        }
      ];

      const narrationConfigs =
      (data.glEntryConfigs || [])
        .filter((e: any) => e.narrationConfig)
        .map((e: any) => ({
          ...e.narrationConfig,
        }));
  
      this.tabs = [
        {
          label: 'GL Entries Config',
          icon: 'conditions_icon.svg',
          data: data.glEntryConfigs || [],
          columns: [
            { label: 'Entry Type', field: 'entryType' },
            { label: 'Account Type', field: 'accountType' },
            { label: 'Amount Source', field: 'amountSource' },
            { label: 'Percentage Value', field: 'percentageValue' },
            { label: 'Fixed Amount', field: 'fixedAmount' },
            { label: 'Amount Column', field: 'amountColumn' }
          ],
          actions: []
        },
        {
          label: 'Narration Config',
          icon: 'conditions_icon.svg',
          data: narrationConfigs,
          columns: [
            { label: 'Custom Text', field: 'customText' },
            { label: 'Column Name', field: 'columnName' },
            { label: 'Text Position', field: 'textPosition' },
            { label: 'Separator', field: 'separator' },
            { label: 'Use Column', field: 'useColumn', type: 'badge' },
            { label: 'Use Custom Text', field: 'useCustomText', type: 'badge' }
          ],
          actions: []
        }
      ];
    }
  
  back(): void {
    this.router.navigate(['/admin/dashboard/httum-config']);
  }
  
  editHttumConfig(): void {
    if (!this.httumConfig) return;
  
    console.log('Navigating to edit with data:', this.httumConfig);
  
    this.router.navigate(['edit', this.httumConfig.id], {
      relativeTo: this.route.parent, // important
      state: { httumConfig: this.httumConfig }
    });
  }
  
  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }
}
