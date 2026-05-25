import { Component } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-module-type-import-dialog',
  standalone: false,
  templateUrl: './module-type-import-dialog.component.html',
  styleUrl: './module-type-import-dialog.component.scss'
})
export class ModuleTypeImportDialogComponent {
  fileName = '';
  parsedPayload: any = null;
  parsingError = '';
  isDragOver = false;

  constructor(private dialogRef: MatDialogRef<ModuleTypeImportDialogComponent>) {}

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
    if (!this.parsedPayload) {
      return;
    }
    this.dialogRef.close(this.parsedPayload);
  }

  close(): void {
    this.dialogRef.close(null);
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
