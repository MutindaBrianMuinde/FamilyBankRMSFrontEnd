import { HttpParams } from '@angular/common/http';
import { Component, EventEmitter, Output, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { ViewTab, ViewDetailsComponent } from 'src/app/shared/components/view-details/view-details.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ServiceService } from '../../services/service.service';
import { AddRollbackComponent } from '../add-rollback/add-rollback.component';

@Component({
  selector: 'app-view-rollback',
  standalone: false,
  templateUrl: './view-rollback.component.html',
  styleUrl: './view-rollback.component.sass',
})
export class ViewRollbackComponent {
  private subject = new Subject<void>();
  
  rollback: any;
  loading = true;
  
  headerTitle = 'Rollback Details';
  headerSubtitle = 'View Rollback';
  
  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];
  
  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;
    @Output() refreshTrigger: EventEmitter<void> = new EventEmitter<void>(); // Changed to void for simpler refresh

  
  constructor(
    private dialog: MatDialog,
    private route: ActivatedRoute,
    private router: Router,
    private rollbackService: ServiceService,
    private snackbar: SnackbarService
  ) { }
  
  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    const statusParam = this.route.snapshot.queryParamMap.get('status');
    console.log('Received route params - id:', idParam, 'status:', statusParam);
    if (!idParam) return;
  
    const id = Number(idParam);
    this.loading = true;
  
    let params = new HttpParams()
      .set('requestStatus', statusParam)
      .set('page', 0)
      .set('size', 10);

      params = params.append('sortBy', 'id');
      params = params.append('sortBy', 'desc');
    this.rollbackService.fetchRollback(params).pipe(takeUntil(this.subject)).subscribe({
      next: (res) => {
        const rollbacks = res.result?.data || [];
        const rollback = rollbacks.find(h => h.id === id);
  
        if (!rollback) {
          this.snackbar.alertError('Rollback not found');
          this.loading = false;
          return;
        }
  
        this.rollback = rollback;
        this.buildView(rollback);
        this.loading = false;
      },
      error: (err) => {
        this.snackbar.alertError('Failed to load Rollbacks');
        this.loading = false;
      }
    });
  }
  
  loadRollbackById(id: number) {
    this.rollbackService.fetchRollbackById(id).pipe(takeUntil(this.subject)).subscribe({
      next: (res) => {
        this.rollback = res;
        this.buildView(res);
        this.loading = false;
      },
      error: (err) => {
        this.snackbar.alertError('Failed to load Rollback details');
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
      { label: 'GL Account', value: Array.isArray(data.glMaintenanceName) ? data.glMaintenanceName[0] : data.glMaintenanceName },
      { label: 'Recon Date', value: this.formatDotNetDate(data.reconDate) },
      { label: 'Maker Reason', value: data.reason },
    ];
  
    this.rightColumnFields = [
      { label: 'Status', value: data.requestStatus },
      { label: 'Requested By', value: data.requestedBy },
      { label: 'Created On', value: this.formatDotNetDate(data.createdAt) },
    ];
  
    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        onClick: () => this.editRollback()
      }
    ];
  
    this.tabs = [
      {
        label: 'GL Account',
        icon: 'gl_icon.svg',
        data: this.rollback,
        columns: [
          { label: 'GL Account', field: 'glMaintenanceName' },
          { label: 'Account Type', field: 'accountType' },
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            onClick: (row: any) => this.router.navigate(["/admin/configurations/gl-maintenance/view", row.id,]),
          }
        ]
      }
    ];
  }
  
  back(): void {
    this.router.navigate(['/users/rollback']);
  }

  openRollbackDialog(actionType: 'UPDATE', data?: any) {
    const dialogRef = this.dialog.open(AddRollbackComponent, {
      width: '700px',
      autoFocus: true,
      data: { actionType, data },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result === 'success') {
        this.buildView(this.rollback); // Refresh the view with updated data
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