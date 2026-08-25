import { HttpParams } from '@angular/common/http';
import { Component, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { ViewTab, ViewDetailsComponent } from 'src/app/shared/components/view-details/view-details.component';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ServiceService } from 'src/app/users/services/service.service';

@Component({
  selector: 'app-view-httum-config',
  standalone: false,
  templateUrl: './view-httum-config.component.html',
  styleUrl: './view-httum-config.component.sass',
})
export class ViewHttumConfigComponent {
  protected readonly permissionsReference = PermissionsReference;
  private subject = new Subject<void>();
  
  httumConfig: any;
  loading = true;
  
  headerTitle = 'Upload File Configuration Details';
  headerSubtitle = 'View Upload File configuration';
  
  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];
  
  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;
  
  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private httumService: ServiceService,
    private snackbar: NotificationToastService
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
          this.snackbar.alertError('Upload File Configuration not found');
          this.loading = false;
          return;
        }
  
        this.httumConfig = httumConfig;
        this.buildView(httumConfig);
        this.loading = false;
      },
      error: (err) => {
        this.snackbar.alertError('Failed to load Upload File configurations');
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
      { label: 'Source Code', value: data.sourceCode },
    ];
  
    this.rightColumnFields = [
      { label: 'Customer Account', value: data.customerAccountColumn },
      { label: 'Status', value: data.approvalStatus },
      { label: 'Currency', value: data.ccyCd },
      { label: 'Created On', value: this.formatDotNetDate(data.createdAt) },
    ];
  
    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_HTTUM_CONFIGURATION,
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
          { label: 'Instrument No', field: "instrumentNo" },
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
        icon: 'gl_icon.svg',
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
    this.router.navigate(['/admin/dashboard/upload-file-config']);
  }
  
  editHttumConfig(): void {
    if (!this.httumConfig) return;
  
    console.log('Navigating to edit with data:', this.httumConfig);
  
    this.router.navigate(['edit', this.httumConfig.id], {
      relativeTo: this.route.parent,
      state: { httumConfig: this.httumConfig }
    });
  }
  
  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }
}