import { HttpParams } from '@angular/common/http';
import { Component, EventEmitter, Input, Output, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';
import { UserError } from 'src/app/shared/data/error';
import { SelectionModel } from '@angular/cdk/collections';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ServiceService } from 'src/app/users/services/service.service';
import { MatDialog } from '@angular/material/dialog';
import { VerifyHttumComponent } from '../dialogs/verify-httum/verify-httum.component';

@Component({
  selector: 'app-httum-records-table',
  standalone: false,
  templateUrl: './httum-records-table.component.html',
  styleUrl: './httum-records-table.component.sass',
})
export class HttumRecordsTableComponent implements OnChanges, OnDestroy {
  @Input() showModuleTypeFilter = false;

  @Input() pageTitle = '';
  @Input() label: string;
  @Input() pageSubtitle = '';
  @Input() TableSubtitle = '';

  searchText: string = '';
  @Output() search = new EventEmitter<string>();
  @Output("search") searchEm: EventEmitter<any[]> = new EventEmitter<any[]>();
  @Output() rowClick = new EventEmitter<any>();
  @Output() update: EventEmitter<number[]> = new EventEmitter<number[]>();
  @Output() triggerAnalytics: EventEmitter<void> = new EventEmitter<void>();

  @Input() columns: any[] = [];
  @Input() data: any[] = [];
  @Input() actions: any[] = [];
  @Input() telcom: string;
  @Input() buttons: string[] = [];

  @Input() showSearch = true;
  @Input() searchPlaceholder = '';
  searchTerm = '';

  private destroy$ = new Subject<void>();

  pageIndex = 0;
  pageSize = 10;
  searchValue: string;

  filteredData: any[] = [];
  pagedData: any[] = [];

  loading: boolean = false;
  selection = new SelectionModel<any>(true, []); // true = multiple selection
  private search$ = new Subject<string>();

  constructor(
    public dialog: MatDialog,
    private snackbar: SnackbarService,
    private httumService: ServiceService
  ) { }

  ngOnInit(): void {
    this.search$.pipe(debounceTime(400), distinctUntilChanged()).subscribe(value => {
      this.searchEm.emit([
        this.pageIndex,
        this.pageSize,
        value
      ]);
    });
    this.updatePagedData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get showSelectColumn(): boolean {
    return this.pageTitle === 'Pending HTTUM';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] && this.data) {
      this.filteredData = [...this.data]; // <-- assign input data to filteredData
      this.pageIndex = 0; // reset to first page
      this.updatePagedData();
    }
  }

  onSearchChange(value: string) {
    this.searchValue = value;
    this.search$.next(value);
  }

  updatePagedData(): void {
    const start = this.pageIndex * this.pageSize;
    this.pagedData = this.filteredData.slice(start, start + this.pageSize);
  }

  postHTTUM() {
    this.loading = true;
    const params = new HttpParams()
      .set("telcom", this.telcom)
    this.httumService.postHttum(params).subscribe({
      next: (response) => {
        this.loading = false;

        if (response.statusCode != 200) {
          throw new UserError("Completed");
        }
        else {
          this.snackbar.showNotification(response.message, "snackbar-success");
        }
      },
      error: (error) => {
        this.loading = false;
        console.log(error, 'error after initiating');

        throw new UserError(error);

      },
      complete: () => (this.loading = false),
    });
  }

  verifyHTTUM() {
    let exceptionId = this.selection.selected.map((selected) => {
      return (selected.rrn);
    })
    console.log('id', exceptionId)

    const dialogRef = this.dialog.open(VerifyHttumComponent, {
      width: "400px",
      data: {
        data: exceptionId,
        action: "Delete",
        title: "Pending HTTUM",
      }
    });
    dialogRef.afterClosed().subscribe((result) => {
      if (result === 'success') {
        console.log('result', result);
        this.selection.clear();          // ✅ clear selected rows
        this.triggerAnalytics.emit();    // ✅ parent refetches data
        this.pageIndex = 0;              // optional: reset pagination
        this.updatePagedData();          // ✅ redraw table
      }
    });
  }

  get totalPages(): number[] {
    return Array.from(
      { length: Math.ceil(this.filteredData.length / this.pageSize) },
      (_, i) => i
    );
  }

  get pageStart(): number {
    return this.filteredData.length ? this.pageIndex * this.pageSize + 1 : 0;
  }

  get pageEnd(): number {
    return Math.min((this.pageIndex + 1) * this.pageSize, this.filteredData.length);
  }

  goToPage(index: number): void {
    this.pageIndex = index;
    this.updatePagedData();
  }

  prevPage(): void {
    if (this.pageIndex > 0) {
      this.pageIndex--;
      this.updatePagedData();
    }
  }

  nextPage(): void {
    if (this.pageIndex < this.totalPages.length - 1) {
      this.pageIndex++;
      this.updatePagedData();
    }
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
      case 'approved':
        return { text: 'Approved', color: 'green' };
      case 'pending':
        return { text: 'Pending', color: 'blue' };
      case 'pending_delete':
        return { text: 'Pending Deletion', color: 'red' };
      default:
        return { text: status || 'Unknown', color: 'gray' };
    }
  }

  getActionLabel(icon: string): string {
    const map: Record<string, string> = {
      visibility: 'View',
      edit: 'Edit',
    };
    return map[icon] || '';
  }

  clearSearch() {
    this.searchText = '';
    this.search.emit('');
    this.onSearchChange(''); 
  }

  getRowNumber(index: number): number {
    return index + 1 + this.pageIndex * this.pageSize;
  }

  isAllSelected(): boolean {
    const numSelected = this.selection.selected.length;
    const numRows = this.filteredData.length;
    return numSelected === numRows && numRows > 0;
  }

  isIndeterminate(): boolean {
    const numSelected = this.selection.selected.length;
    const numRows = this.filteredData.length;
    return numSelected > 0 && numSelected < numRows;
  }

  masterToggle(event: Event): void {
    event.stopPropagation();

    if (this.isAllSelected()) {
      this.selection.clear();
    } else {
      this.filteredData.forEach(row => this.selection.select(row));
    }
  }

  toggleRow(row: any, event: Event): void {
    event.stopPropagation();
    this.selection.toggle(row);
  }
}
