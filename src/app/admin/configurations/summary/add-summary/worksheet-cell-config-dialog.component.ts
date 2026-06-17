import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

type WorksheetCellKind = 'empty' | 'source' | 'formula' | 'section' | 'derived';

type DerivedOperator = 'plus' | 'minus' | 'multiple' | 'divide';

interface DerivedSegment {
    source: string;
    operator?: DerivedOperator;
}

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
    sortByTranAmount?: boolean;
    valueOptions: WorksheetCellConfigOption[];
    sectionOptions: WorksheetCellConfigOption[];
}

export interface WorksheetCellConfigDialogResult {
    kind: WorksheetCellKind;
    source: string;
    formula: string;
    outputName: string;
    sortByTranAmount: boolean;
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
    sortByTranAmount: boolean;
    sectionSources: string[] = [];
    derivedSegments: DerivedSegment[] = [];
    readonly derivedOperators: Array<{ value: DerivedOperator; label: string }> = [
        { value: 'plus', label: '+' },
        { value: 'minus', label: '-' },
        { value: 'multiple', label: '*' },
        { value: 'divide', label: '/' }
    ];

    constructor(
        private dialogRef: MatDialogRef<WorksheetCellConfigDialogComponent>,
        @Inject(MAT_DIALOG_DATA) public data: WorksheetCellConfigDialogData
    ) {
        this.kind = data.kind || 'empty';
        this.source = data.source || '';
        this.formula = data.formula || '';
        this.outputName = data.outputName || '';
        this.sortByTranAmount = !!data.sortByTranAmount;
        this.sectionSources = this.decodeSectionSources(this.source);
        this.derivedSegments = this.decodeDerivedSource(this.source);
        if (this.kind === 'derived' && this.derivedSegments.length === 0) {
            this.derivedSegments = [{ source: '' }];
        }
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
        if (this.kind === 'derived') {
            return this.derivedSegments.length > 0
                && this.derivedSegments.every((segment, index) =>
                    !!(segment.source || '').trim() && (index === this.derivedSegments.length - 1 || !!segment.operator)
                );
        }
        return true;
    }

    onKindChange(kind: WorksheetCellKind): void {
        this.kind = kind;
        if (kind === 'source' || kind === 'section') {
            return;
        }
        if (kind === 'derived') {
            if (this.derivedSegments.length === 0) {
                this.derivedSegments = [{ source: '' }];
            }
            return;
        }
        this.source = '';
        this.sectionSources = [];
    }

    addDerivedSegment(): void {
        if (this.derivedSegments.length > 0) {
            this.derivedSegments[this.derivedSegments.length - 1].operator ||= 'plus';
        }
        this.derivedSegments.push({ source: '' });
    }

    removeDerivedSegment(index: number): void {
        this.derivedSegments.splice(index, 1);
        if (this.derivedSegments.length === 0) {
            this.derivedSegments.push({ source: '' });
            return;
        }
        if (index > 0 && index === this.derivedSegments.length) {
            this.derivedSegments[index - 1].operator = undefined;
        }
    }

    onCancel(): void {
        this.dialogRef.close(null);
    }

    onConfirm(): void {
        const sourceValue = this.kind === 'section'
            ? this.encodeSectionSources(this.sectionSources)
            : this.kind === 'derived'
                ? this.encodeDerivedSource(this.derivedSegments)
            : (this.source || '').trim();

        this.dialogRef.close({
            kind: this.kind,
            source: sourceValue,
            formula: (this.formula || '').trim(),
            outputName: (this.outputName || '').trim(),
            sortByTranAmount: this.kind === 'section' ? this.sortByTranAmount : false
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

    private decodeDerivedSource(source: string): DerivedSegment[] {
        const raw = (source || '').trim();
        if (!raw || !raw.startsWith('derived::')) {
            return [];
        }
        const encoded = raw.substring('derived::'.length);
        const tokens = encoded.split('||').map((t) => t.trim()).filter(Boolean);
        const segments: DerivedSegment[] = [];
        for (let i = 0; i < tokens.length; i += 2) {
            const valueToken = tokens[i];
            if (!valueToken || !valueToken.startsWith('value=')) {
                continue;
            }
            const sourceValue = decodeURIComponent(valueToken.substring('value='.length));
            const operatorToken = tokens[i + 1];
            const operatorValue = operatorToken && operatorToken.startsWith('op=')
                ? (decodeURIComponent(operatorToken.substring('op='.length)) as DerivedOperator)
                : undefined;
            segments.push({ source: sourceValue, operator: operatorValue });
        }
        if (segments.length > 0) {
            segments[segments.length - 1].operator = undefined;
        }
        return segments;
    }

    private encodeDerivedSource(segments: DerivedSegment[]): string {
        const normalized = (segments || [])
            .map((segment) => ({
                source: (segment.source || '').trim(),
                operator: segment.operator
            }))
            .filter((segment) => !!segment.source);
        if (normalized.length === 0) {
            return '';
        }
        const encodedTokens: string[] = [];
        normalized.forEach((segment, index) => {
            encodedTokens.push(`value=${encodeURIComponent(segment.source)}`);
            if (index < normalized.length - 1) {
                encodedTokens.push(`op=${encodeURIComponent(segment.operator || 'plus')}`);
            }
        });
        return `derived::${encodedTokens.join('||')}`;
    }
}
