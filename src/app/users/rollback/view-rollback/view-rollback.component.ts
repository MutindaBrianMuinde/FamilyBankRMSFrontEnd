import { HttpParams } from '@angular/common/http';
import { Component, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { ViewTab, ViewDetailsComponent } from 'src/app/shared/components/view-details/view-details.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ServiceService } from '../../services/service.service';
import { AddRollbackComponent } from '../add-rollback/add-rollback.component';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-view-rollback',
  standalone: false,
  templateUrl: './view-rollback.component.html',
  styleUrl: './view-rollback.component.sass',
})
export class ViewRollbackComponent {
  protected readonly permissionsReference = PermissionsReference;
  private subject = new Subject<void>();
  loading = true;

  page = 0;
  size = 10;
  sortBy = "id";
  direction = "desc";

  rollback!: any;
  rollbackId!: number;

  isLoading = true;
  moduleTypes: any[] = [];

  glAccounts: any[] = [];

  tabs: ViewTab<any>[] = [];
  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  statusParam: string;

  headerTitle = 'Rollback Details';
  headerSubtitle = 'View rollback details';

  rollbackFeatures?: {
    leftColumn: { label: string; value: string; clickable?: boolean }[];
    rightColumn: { label: string; value: string; clickable?: boolean }[];
  };

  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private dialog: MatDialog,
    private configService: ConfigshandlerService,
    private rollbackService: ServiceService,
    private snackbar: SnackbarService
  ) { }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    this.statusParam = this.route.snapshot.queryParamMap.get('status');
    console.log('ID Param:', idParam);
    console.log('Status Param:', this.statusParam); 
    if (idParam) {
      this.rollbackId = Number(idParam);
      this.loadRollbackDetails(this.rollbackId, this.statusParam);
    }
  }

  loadRollbackDetails(id: number, status?: string): void {
    this.loading = true;

    const params = new HttpParams()
      .set('requestStatus', this.statusParam ?? '')
      .set('page', 0)
      .set('size', 1000)
      .set('sortBy', 'id')
      .set('direction', 'desc');
    this.rollbackService.fetchRollback(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (response) => {
          const rollbackList = response?.result?.data ?? [];

          // Find rollback by ID from route
          const rollbackData = rollbackList.find(
            (item: any) => item.id === id
          );

          if (!rollbackData) {
            this.snackbar.alertError('Rollback not found for ID: ' + id);
            this.loading = false;
            return;
          }

          this.rollback = rollbackData;

          // Build features
          this.rollbackFeatures = {
            leftColumn: [
              { label: 'Maker Reason', value: rollbackData.reason },
              { label: 'Requested By', value: rollbackData.requestedBy },
            ],
            rightColumn: [
              { label: 'Checker Reason', value: rollbackData.verifierRemarks },
              { label: 'Verified By', value: rollbackData.verifiedBy },
              { label: 'Verified At', value: this.formatReconDateTime(rollbackData.verifiedAt) },
            ]
          };

          this.buildView(rollbackData);

          const glIds: number[] = rollbackData.glMaintenanceId ?? [];

          if (!glIds.length) {
            this.buildTabs([]);
            this.loading = false;
            return;
          }

          const glRequests = glIds.map(glId =>
            this.configService.getGLAccountById(glId)
          );

          forkJoin(glRequests)
            .pipe(takeUntil(this.subject))
            .subscribe({
              next: (glAccounts) => {
                const allGLAccounts = glAccounts;
                this.glAccounts = allGLAccounts.filter((sub: any) => sub.status === true);
                this.buildTabs(this.glAccounts);
                this.loading = false;
              },
              error: (err) => {
                this.snackbar.alertError('Failed to load GL accounts: ' + err.message);
                this.loading = false;
              }
            });
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load rollback data: ' + err.message);
          this.loading = false;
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
        return `${year}-${month}-${day}, ${hours}:${minutes}`;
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
  
  buildView(data: any) {
    this.leftColumnFields = [
      { label: 'Module Name', value: data.moduleTypeName },
      { label: 'Recon Date', value: data.reconDate },
    ];
  
    this.rightColumnFields = [
      { label: 'Status', value: data.requestStatus },
      { label: 'Created On', value: this.formatReconDateTime(data.createdAt) },
    ];
  
    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_ROLLBACK,
        onClick: () => this.editRollback()
      }
    ];
  }

  buildTabs(gls: any[]): void {
    this.tabs = [
      {
        label: 'GL Accounts',
        icon: 'gl_icon.svg',
        data: gls,
        columns: [
          { label: 'Gl Account', field: 'glName' },
          { label: 'Gl Number', field: 'glNumber' },
          { label: 'Statement Account Number', field: 'statementAccountNumber' },
          { label: 'Status', field: 'status', type: 'badge' }
        ],
          actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.EDIT_GL_MAINTENANCE,
            onClick: (row: any) => this.router.navigate(["/admin/configurations/gl-maintenance/view", row.id]),
          }
        ]
      }
    ];
  }
  
  back(): void {
    this.router.navigate(['/users/rollback']);
  }

  openRollbackDialog(actionType: 'UPDATE', rollback?: any) {
    const dialogRef = this.dialog.open(AddRollbackComponent, {
      width: '900px',
      autoFocus: true,
      data: { actionType, rollback },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result === 'success') {
        this.loadRollbackDetails(this.rollbackId, this.statusParam);
      }
    });
  }
  
  editRollback(): void {
    this.openRollbackDialog("UPDATE", this.rollback);
  }
  
  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }
}