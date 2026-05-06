import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

type WorksheetCellKind = 'empty' | 'source' | 'formula' | 'section';

export interface WorksheetCellConfigOption {
    value: string;
    label: string;
}

export interface WorksheetCellConfigDialogData {
    address: string;
    kind: WorksheetCellKind;
    source: string;
    formula: string;
    outputName: string;
    valueOptions: WorksheetCellConfigOption[];
    sectionOptions: WorksheetCellConfigOption[];
}

export interface WorksheetCellConfigDialogResult {
    kind: WorksheetCellKind;
    source: string;
    formula: string;
    outputName: string;
}

@Component({
    selector: 'app-worksheet-cell-config-dialog',
    standalone: false,
    templateUrl: './worksheet-cell-config-dialog.component.html'
})
export class WorksheetCellConfigDialogComponent {
    kind: WorksheetCellKind;
    source: string;
    formula: string;
    outputName: string;
    sectionSources: string[] = [];

    constructor(
        private dialogRef: MatDialogRef<WorksheetCellConfigDialogComponent>,
        @Inject(MAT_DIALOG_DATA) public data: WorksheetCellConfigDialogData
    ) {
        this.kind = data.kind || 'empty';
        this.source = data.source || '';
        this.formula = data.formula || '';
        this.outputName = data.outputName || '';
        this.sectionSources = this.decodeSectionSources(this.source);
    }

    get sourceOptions(): WorksheetCellConfigOption[] {
        return this.kind === 'section' ? this.data.sectionOptions : this.data.valueOptions;
    }

    get sourceLabel(): string {
        return this.kind === 'section' ? 'Transaction Section' : 'Value';
    }

    get canSave(): boolean {
        if (this.kind === 'source') {
            return !!this.source;
        }
        if (this.kind === 'section') {
            return this.sectionSources.length > 0;
        }
        if (this.kind === 'formula') {
            const formula = (this.formula || '').trim();
            return !!formula && formula.startsWith('=');
        }
        return true;
    }

    onKindChange(kind: WorksheetCellKind): void {
        this.kind = kind;
        if (kind === 'source' || kind === 'section') {
            return;
        }
        this.source = '';
        this.sectionSources = [];
    }

    onCancel(): void {
        this.dialogRef.close(null);
    }

    onConfirm(): void {
        const sourceValue = this.kind === 'section'
            ? this.encodeSectionSources(this.sectionSources)
            : (this.source || '').trim();

        this.dialogRef.close({
            kind: this.kind,
            source: sourceValue,
            formula: (this.formula || '').trim(),
            outputName: (this.outputName || '').trim()
        } as WorksheetCellConfigDialogResult);
    }

    private decodeSectionSources(source: string): string[] {
        const raw = (source || '').trim();
        if (!raw) return [];
        if (raw.startsWith('section_merge::')) {
            const merged = raw.substring('section_merge::'.length);
            return merged.split('||').map((s) => s.trim()).filter(Boolean);
        }
        return [raw];
    }

    private encodeSectionSources(sources: string[]): string {
        const selected = (sources || []).map((s) => (s || '').trim()).filter(Boolean);
        if (selected.length <= 1) {
            return selected[0] || '';
        }
        return `section_merge::${selected.join('||')}`;
    }
}
