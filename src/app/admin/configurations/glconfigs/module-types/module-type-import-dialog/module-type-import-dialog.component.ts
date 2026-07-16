import { Component, Inject, OnInit, OnDestroy } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatDialogRef } from '@angular/material/dialog';
import { ConfigshandlerService, ModuleType } from '../../services/configshandler.service';
import { Observable, Subject, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, map, switchMap } from 'rxjs/operators';

export interface ImportDialogData {
  mode?: 'module' | 'gl';
  title?: string;
  hint?: string;
  moduleTypes?: ModuleType[];
}

@Component({
  selector: 'app-module-type-import-dialog',
  standalone: false,
  templateUrl: './module-type-import-dialog.component.html',
  styleUrl: './module-type-import-dialog.component.scss'
})
export class ModuleTypeImportDialogComponent implements OnInit, OnDestroy {
  fileName = '';
  parsedPayload: any = null;
  parsingError = '';
  isDragOver = false;
  selectedModuleTypeId: number | null = null;
  isLoadingModuleTypes = false;
  searchTerm = '';
  private searchSubject = new Subject<string>();
  private allModuleTypes: ModuleType[] = [];
  private filteredModuleTypes: ModuleType[] = [];

  constructor(
    private dialogRef: MatDialogRef<ModuleTypeImportDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: ImportDialogData | null,
    private configService: ConfigshandlerService
  ) {}

  ngOnInit(): void {
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(term => this.fetchModuleTypes(term))
    ).subscribe({
      next: (modules) => {
        this.allModuleTypes = modules;
        this.filteredModuleTypes = modules;
        this.isLoadingModuleTypes = false;
      },
      error: () => {
        this.allModuleTypes = [];
        this.filteredModuleTypes = [];
        this.isLoadingModuleTypes = false;
      }
    });
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  get isGlImport(): boolean {
    return this.data?.mode === 'gl';
  }

  get title(): string {
    return this.data?.title || (this.isGlImport ? 'Import GL Configuration' : 'Import Module Type');
  }

  get hint(): string {
    return this.data?.hint
      || (this.isGlImport
        ? 'Drop the GL export JSON file here, then choose the module it should be imported under.'
        : 'Drop the module JSON file here or choose one from your device.');
  }

  get moduleTypes(): ModuleType[] {
    return this.filteredModuleTypes;
  }

  onModuleSelectOpened(isOpened: boolean): void {
    if (!isOpened) {
      return;
    }

    if (this.filteredModuleTypes.length) {
      return;
    }

    this.onModuleSearchInput(this.searchTerm);
  }

  onModuleSearchInput(value: string): void {
    this.searchTerm = value?.trim() ?? '';
    this.searchSubject.next(this.searchTerm);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.processFile(file);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    this.processFile(file);
    input.value = '';
  }

  chooseFile(fileInput: HTMLInputElement): void {
    fileInput.click();
  }

  clearFile(): void {
    this.fileName = '';
    this.parsedPayload = null;
    this.parsingError = '';
  }

  importFile(): void {
    if (!this.parsedPayload || (this.isGlImport && !this.selectedModuleTypeId)) {
      return;
    }
    if (this.isGlImport) {
      this.dialogRef.close({
        payload: this.parsedPayload,
        moduleTypeId: this.selectedModuleTypeId
      });
      return;
    }
    this.dialogRef.close(this.parsedPayload);
  }

  close(): void {
    this.dialogRef.close(null);
  }

  private fetchModuleTypes(term: string): Observable<ModuleType[]> {
    const normalizedTerm = term?.trim() ?? '';
    this.isLoadingModuleTypes = true;

    if (normalizedTerm) {
      return this.configService.searchAllModuleTypes({
        page: 0,
        size: 1000,
        sortBy: 'moduleName',
        direction: 'asc',
        searchValue: normalizedTerm
      }).pipe(
        map((result) => this.normalizeModuleTypes(result?.data || [])),
        catchError(() => of([]))
      );
    }

    if (this.data?.moduleTypes?.length) {
      return of(this.normalizeModuleTypes(this.data.moduleTypes));
    }

    return this.configService.getAllModuleTypes(0, 1000, 'moduleName', 'asc').pipe(
      map((modules) => this.normalizeModuleTypes(modules)),
      catchError(() => of([]))
    );
  }

  private normalizeModuleTypes(modules: any[]): ModuleType[] {
    return (modules || []).map((module: any) => ({
      ...module,
      id: module.id,
      name: module.name || module.moduleName || ''
    }));
  }

  private processFile(file: File): void {
    this.fileName = file.name;
    this.parsedPayload = null;
    this.parsingError = '';

    if (!file.name.toLowerCase().endsWith('.json')) {
      this.parsingError = 'Please upload a JSON file.';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        this.parsedPayload = JSON.parse(String(reader.result || '{}'));
      } catch (error: any) {
        this.parsingError = `Invalid JSON file: ${error?.message || 'parse error'}`;
      }
    };
    reader.onerror = () => {
      this.parsingError = 'Failed to read file.';
    };
    reader.readAsText(file);
  }
}
