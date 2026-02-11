import { SelectionModel } from '@angular/cdk/collections';
import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnInit,
  SimpleChanges,
  OnChanges,
  ChangeDetectorRef
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ColumnPreferenceModalComponent } from '../column-preference-modal/column-preference-modal.component';
import { VerifyHttumComponent } from 'src/app/admin/dashboard/httum-records/dialogs/verify-httum/verify-httum.component';
import { ServiceService } from '../../services/service.service';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';

interface VerifyResponse {
  data: {
    statusCode: number;
    message: string;
  };
}

@Component({
  selector: 'app-recon-dashboard-table',
  standalone: false,
  templateUrl: './recon-dashboard-table.component.html',
  styleUrl: './recon-dashboard-table.component.sass'
})
export class ReconDashboardTableComponent implements OnChanges {
  @Input() pageTitle = "";
  @Input() pageSubtitle = "";
  @Input() TableSubtitle = "";

  searchText: string = "";
  @Output() search = new EventEmitter<string>();
  @Input() columnPreferenceData: any;
  @Input() columns: any[] = [];
  @Input() data: any[] = [];
  @Input() actions: any[] = [];
  @Input() buttons: string[] = [];
  @Input() activeTab: string;

  @Input() showSearch = true;
  @Input() searchPlaceholder = "Search";

  searchTerm = "";
  selectedRows = new Set<any>();
  pagedData: any[] = [];

  @Input() pageIndex = 0;
  @Input() pageSize = 10;
  @Input() totalElements = 0;

  @Output() pageChange = new EventEmitter<{ pageIndex: number; pageSize: number }>();
  @Output() rowClick = new EventEmitter<any>();
  @Output() columnsChanged = new EventEmitter<any>();
  @Output() triggerAnalytics: EventEmitter<void> = new EventEmitter<void>();

  filteredData: any[] = [];
  selection = new SelectionModel<any>(true, []); // true = multiple selection

  constructor(
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef,
    private snackbar: SnackbarService,
    private httumService: ServiceService
  ) { }

  ngOnChanges(changes: SimpleChanges): void {
    console.log('tab', this.activeTab);
    if (changes['columns'] && this.showSelectColumn) {
      const hasSelect = this.columns.some(c => c.field === 'select');
      if (!hasSelect) {
        this.columns = [
          { field: 'select', label: '', type: 'checkbox' }, // Changed from 'select' to 'checkbox'
          ...this.columns
        ];
      }
    }

    if (changes["data"]) {
      this.applyFilter();
      this.updatePagedData();
      // // Clear selection when data changes
      // this.selection.clear();
      // this.cdr.detectChanges();
    }
  }

  // Add this new method
  updatePagedData(): void {
    const startIndex = this.pageIndex * this.pageSize;
    const endIndex = startIndex + this.pageSize;
    this.pagedData = this.filteredData.slice(startIndex, endIndex);
  }

  onSearch(): void {
    this.pageIndex = 0;
    this.applyFilter();
    this.updatePagedData();
  }

  applyFilter(): void {
    if (!this.searchTerm) {
      this.filteredData = [...this.data];
    } else {
      const term = this.searchTerm.toLowerCase();
      this.filteredData = this.data.filter((row) =>
        Object.values(row).some((value) =>
          String(value).toLowerCase().includes(term)
        )
      );
    }
    this.updatePagedData();
  }

  get showSelectColumn(): boolean {
    return ['Validate HTTUM', 'Verify HTTUM'].includes(this.TableSubtitle);
  }

  validateHTTUM() {
    let exceptionId = this.selection.selected.map((selected) => {
      return (selected.id);
    })
    console.log('id', exceptionId)

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Validate HTTUM Transaction Record(s)',
        message: `Are you sure you want to validate the HTTUM record(s)?`,
        confirmText: 'Validate',
        cancelText: 'Cancel',
      }
    });
    
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.httumService.markHTTUMExceptions(exceptionId).subscribe({
          next: (res: VerifyResponse) => {
            this.snackbar.alertSuccess(res.data.message);
            this.selection.clear();          // ✅ clear selected rows
            this.triggerAnalytics.emit();    // ✅ parent refetches data
            this.pageIndex = 0;              // optional: reset pagination
            this.updatePagedData();  
          },
          error: (err) => {
            console.error('Delete failed:', err);
            const errorMessage =
              err?.error?.error ||   // backend sends { error: "..." }
              err?.error?.message ||
              'Approval failed';
            this.snackbar.alertError(errorMessage);
          }
        });
      }
    });
  
    // const dialogRef = this.dialog.open(VerifyHttumComponent, {
    //   width: "400px",
    //   data: {
    //     data: exceptionId,
    //     action: "Delete",
    //     title: this.activeTab,
    //   }
    // });
    // dialogRef.afterClosed().subscribe((result) => {
    //   if (result === 'success') {
    //     console.log('result', result);
    //     this.selection.clear();          // ✅ clear selected rows
    //     this.triggerAnalytics.emit();    // ✅ parent refetches data
    //     this.pageIndex = 0;              // optional: reset pagination
    //     this.updatePagedData();          // ✅ redraw table
    //   }
    // });
  }

  verifyHTTUM() {
    let exceptionId = this.selection.selected.map((selected) => {
      return (selected.id);
    })
    console.log('id', exceptionId)

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Verify HTTUM Transaction Record(s)',
        message: `Are you sure you want to verify the HTTUM record(s)?`,
        confirmText: 'Verify',
        cancelText: 'Cancel',
      }
    });
    
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.httumService.verifyHTTUMExceptions(exceptionId).subscribe({
          next: (res: VerifyResponse) => {
            this.snackbar.alertSuccess(res.data.message);
            this.selection.clear();          // ✅ clear selected rows
            this.triggerAnalytics.emit();    // ✅ parent refetches data
            this.pageIndex = 0;              // optional: reset pagination
            this.updatePagedData();  
          },
          error: (err) => {
            console.error('Delete failed:', err);
            const errorMessage =
              err?.error?.error ||   // backend sends { error: "..." }
              err?.error?.message ||
              'Approval failed';
            this.snackbar.alertError(errorMessage);
          }
        });
      }
    });
  
    // const dialogRef = this.dialog.open(VerifyHttumComponent, {
    //   width: "400px",
    //   data: {
    //     data: exceptionId,
    //     action: "Delete",
    //     title: "Verify HTTUM",
    //   }
    // });
    // dialogRef.afterClosed().subscribe((result) => {
    //   if (result === 'success') {
    //     console.log('result', result);
    //     this.selection.clear();          // ✅ clear selected rows
    //     this.triggerAnalytics.emit();    // ✅ parent refetches data
    //     this.pageIndex = 0;              // optional: reset pagination
    //     this.updatePagedData();          // ✅ redraw table
    //   }
    // });
  }
  
  get pageStart(): number {
    return this.totalElements === 0
      ? 0
      : this.pageIndex * this.pageSize + 1;
  }

  get totalPages(): number {
    return Math.ceil(this.totalElements / this.pageSize);
  }

  get pageEnd(): number {
    return Math.min(
      (this.pageIndex + 1) * this.pageSize,
      this.totalElements
    );
  }

  prevPage(): void {
    if (this.pageIndex > 0) {
      this.pageChange.emit({
        pageIndex: this.pageIndex - 1,
        pageSize: this.pageSize
      });
    }
  }

  nextPage(): void {
    if (this.pageIndex < this.totalPages - 1) {
        this.pageChange.emit({
          pageIndex: this.pageIndex + 1,
          pageSize: this.pageSize
        });
      }
  }

  goToPage(index: number): void {
    this.pageChange.emit({
        pageIndex: index,
        pageSize: this.pageSize
      });
  }

  get canShowActionButton(): boolean {
    return (this.TableSubtitle === 'Validate HTTUM' || this.TableSubtitle === 'Verify HTTUM') 
    && this.selection.hasValue();
  }

  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.filteredData.length;
    return numSelected === numRows;
  }

  masterToggle(event: Event): void {
    event.stopPropagation();

    if (this.isAllSelected()) {
      this.selection.clear();
    } else {
      this.filteredData.forEach(row => this.selection.select(row));
    }
    this.cdr.detectChanges();
  }

  isIndeterminate(): boolean {
    const numSelected = this.selection.selected.length;
    const numRows = this.pagedData.length;
    return numSelected > 0 && numSelected < numRows;
  }

  toggleRow(row: any, event: Event): void {
    event.stopPropagation();
    this.selection.toggle(row);
    this.cdr.detectChanges();
  }

  formatBackendDate(value: any): Date | null {
    if (!value) return null;

    // LocalDate → [yyyy, mm, dd]
    if (Array.isArray(value) && value.length === 3) {
      const [year, month, day] = value;
      return new Date(year, month - 1, day);
    }

    // LocalDateTime → [yyyy, mm, dd, hh, mm, ss, nanos]
    if (Array.isArray(value) && value.length >= 6) {
      const [year, month, day, hour, minute, second] = value;
      return new Date(year, month - 1, day, hour, minute, second);
    }

    // Already a valid date/string
    return new Date(value);
  }

  getStatusBadge(status: string) {
    const statusLower = (status || '').toLowerCase();

    switch (statusLower) {
      case 'exception':
        return { text: 'Exception', color: 'red' };
      case 'match':
        return { text: 'Match', color: 'emerald' };
      case 'pending':
        return { text: 'Pending', color: 'amber' };
      case 'verified':
        return { text: 'Verified', color: 'blue' };
      case 'active':
        return { text: 'Active', color: 'emerald' };
      case 'locked':
        return { text: 'Locked', color: 'rose' };
      default:
        return { text: status || 'Unknown', color: 'blue' };
    }
  }

  getActionLabel(icon: string): string {
    const map: any = {
      visibility: "View",
    };
    return map[icon] || "";
  }

  clearSearch() {
    this.searchText = "";
    this.search.emit("");
  }

  getRowNumber(index: number): number {
    return index + 1 + this.pageIndex * this.pageSize;
  }

  openSettings() {
    if(!this.columnPreferenceData || this.columnPreferenceData === null) return
    const dialogRef = this.dialog.open(ColumnPreferenceModalComponent, {
      width: '400px',
      height: '600px',
      data: {
        ...this.columnPreferenceData
      }
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (!result) return;

      console.log("Dialog closed with data:", result);
      this.columnsChanged.emit(result.columnPreference);
    });
  }
}