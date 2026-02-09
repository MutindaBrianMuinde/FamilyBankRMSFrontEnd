import { Component, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatDialog } from '@angular/material/dialog';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { AddRollbackComponent } from '../add-rollback/add-rollback.component';
import { ServiceService } from '../../services/service.service';
import { HttpParams } from '@angular/common/http';

@Component({
  selector: 'app-view-rollback',
  standalone: false,
  templateUrl: './view-rollback.component.html',
  styleUrl: './view-rollback.component.sass',
})
export class ViewRollbackComponent {
  private subject = new Subject<void>();
  loading = true;

  page = 0;
  size = 10;
  sortBy = "id";
  direction = "asc";

  rollback!: any;
  isLoading = true;
  moduleTypes: any[] = [];
  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  glAccounts: any[] = [];

  tabs: ViewTab<any>[] = [];
  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];

  headerTitle = 'Rollback Details';
  headerSubtitle = 'View rollback configuration';

  rollbackFeatures?: {
  leftColumn: { label: string; value: string; clickable?: boolean }[];
  // rightColumn: { label: string; value: string; clickable?: boolean }[];
};

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private rollbackService: ServiceService,
    private configService: ConfigshandlerService,
    private dialog: MatDialog,
    private snackbar: SnackbarService
  ) { }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      const id = Number(idParam);
      this.loadRollbackDetails(id);
    }
  }

  loadRollbackDetails(id: number): void {
    this.loading = true;

    const baseParams = () => {
      let params = new HttpParams()
        .set('requestStatus', status)
        .set('page', 0)
        .set('size', 10);

      params = params.append('sortBy', id);
      params = params.append('sortBy', 'desc');

      return params;
    };

    forkJoin({
      rollback: this.rollbackService.fetchRollback(baseParams()),
      gls: this.configService.getAllGLAccounts(),
    }).pipe(takeUntil(this.subject))
      .subscribe({
        next: ({ rollback, gls }) => {
          console.log('Fetched rollback details:', rollback);
          this.rollback = rollback;

          this.rollbackFeatures = {
            leftColumn: [
              { label: 'Requested By', value: rollback.requestedBy ? new Date(rollback.requestBy).toLocaleString() : 'N/A'},
              { label: 'Rollback Status', value: rollback.processingStatus },
              { label: 'Checker Reason', value: rollback.verifierRemarks || 'N/A' },
              { label: 'Verified By', value: rollback.verifiedBy || 'N/A' },
              { label: 'Verified At', value: rollback.verifiedAt ? new Date(rollback.verifiedAt).toLocaleString() : 'N/A'}
            ],
          };

          this.glAccounts = (gls?.result?.data ?? []).filter(
            (gl: any) => gl.moduleTypeId === module.id
          );

          this.buildColumns(rollback);
          this.buildTabs(this.glAccounts);

          this.loading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load module data: ' + err.message);
          this.loading = false;
        }
      });
  }

  buildColumns(rollback: any): void {
    this.leftColumnFields = [
      { label: 'Module Name', value: rollback.glMaintenanceName },
      { label: 'Recon Date', value: rollback.reconDate },
    ];

    this.rightColumnFields = [
      { label: 'Maker Reason', value: rollback.reason },
      { label: 'Created On', value: rollback.createdAt },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        onClick: () => this.editRollback(this.rollback.id)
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
            onClick: (row: any) => this.viewModuleType()
          }
        ]
      },
    ];
  }

  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }

  openRollbackDialog(actionType: 'UPDATE', data?: any) {
    const dialogRef = this.dialog.open(AddRollbackComponent, {
      width: '700px',
      autoFocus: true,
      data: { actionType, data },
    });
  
    dialogRef.afterClosed().subscribe((result) => {
      if (result === 'success') {
        // this.loadRollbackDetails(this.rollback.id);
      }
    });
  }

  editRollback(data: any): void {
    this.openRollbackDialog("UPDATE", data);
  }

  viewModuleType(): void {
    this.router.navigate([
      '/admin/configurations/module-types',
    ]);
  }
}
