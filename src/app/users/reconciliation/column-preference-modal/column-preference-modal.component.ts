import { Component, computed, Signal, signal, Input, Inject, OnInit, Output, EventEmitter } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { CdkDragDrop, moveItemInArray, DragDropModule } from '@angular/cdk/drag-drop';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';
import { ReconService } from 'src/app/admin/configurations/recon-status/recon.service';
import { catchError, tap, throwError } from 'rxjs';

@Component({
  selector: 'app-column-preference-modal',
  standalone: false,
  templateUrl: './column-preference-modal.component.html',
  styleUrl: './column-preference-modal.component.scss',
})
export class ColumnPreferenceModalComponent implements OnInit {

  //Event emitter
  // @Output() columnsChanged = new EventEmitter<Set<any>>();

  constructor(
    private tokenStorage: TokenStorageService,
    private reconService: ReconService,
    public dialogRef: MatDialogRef<ColumnPreferenceModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {

  }

  ngOnInit() {
    console.log("Dialog data received:", this.data);
    const set = new Set(this.selectedColumns())
    this.data.columnPreference.forEach((column: string) => {
      set.add(column)
    })
    this.selectedColumns.set(set)
  }

  searchTerm: string = '';
  selectedColumns = signal<Set<string>>(new Set());
  isSaving = signal<boolean>(false);



  /** Derived list: selected first, unselected last (keeps order) */
  columns = computed(() => {
    const cols = this.data.allColumns;
    return [
      ...cols.filter(c => this.selectedColumns().has(c)),
      ...cols.filter(c => !this.selectedColumns().has(c))
    ];
  });

  /** Toggle star */
  selectColumn(column: string) {
    const set = new Set(this.selectedColumns());

    if (set.has(column)) {
      set.delete(column);
    } else {
      set.add(column);
    }

    this.selectedColumns.set(set);
  }

  /** Icon resolver */
  getIcon(column: string): string {
    return this.selectedColumns().has(column)
      ? 'Star_filled.svg'
      : 'Star_unfilled.svg';
  }

  /** Only allow dragging selected items */
  canDrag(column: string): boolean {
    return this.selectedColumns().has(column);
  }

  /** Drag handler (FIXED) */
  drop(event: CdkDragDrop<string[]>) {
    const selected = this.data.allColumns
      .filter(c => this.selectedColumns().has(c));

    moveItemInArray(selected, event.previousIndex, event.currentIndex);
    console.log('Reordered selected columns:', selected);
    const unselected = this.data.allColumns
      .filter(c => !this.selectedColumns().has(c));

    // 🔑 update source-of-truth
    this.data.allColumns = [...selected, ...unselected];

    this.selectedColumns.set(new Set(selected));

  }

  close() {
    this.dialogRef.close();
  }
  onSearch(): void {
    // Implement search logic if needed
  }

  savePreferences() {
    this.isSaving.set(true);
    const payload = {
      id:  this.data.id,
      email: this.data.email,
      moduleTypeId: this.data.moduleTypeId,
      statusClassificationName: this.data.statusClassificationName,
      columnPreference: Array.from(this.selectedColumns())
    }
    console.log("Payload", payload)

    this.reconService.saveTablePreference(payload)
      .pipe()
      .subscribe({
        next: (response: any) => {
          console.log('Table preference saved successfully', response);
          this.isSaving.set(false);
          this.dialogRef.close({ columnPreference: this.selectedColumns() })
        },
        error: (error: any) => {
          console.error('Error fetching any details', error);
          this.isSaving.set(false);
          return throwError(() => new Error(error.message));
        }
      })
  }

  filterColumns(searchTerm?: string): string[] {
    if (!searchTerm) {
      return this.data.allColumns.slice(0, 5); // Limit to top 5 results
    }
    const lowerSearchTerm = searchTerm.toLowerCase();
    return this.data.allColumns.filter((column: string) =>
      column.toLowerCase().includes(lowerSearchTerm)
    ).slice(0, 5); // Limit to top 5 results
  }

  onColumnSelected(column: string): void {
    if (this.selectedColumns().has(column)) {
      this.selectedColumns().delete(column);
    } else {
      this.selectedColumns().add(column);
    }
  }


}