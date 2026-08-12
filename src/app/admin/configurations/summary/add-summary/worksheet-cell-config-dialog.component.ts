import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

type WorksheetCellKind = 'empty' | 'source' | 'formula' | 'section' | 'derived';

type DerivedOperator = 'plus' | 'minus' | 'multiple' | 'divide';

interface DerivedSegment {
    source: string;
    operator?: DerivedOperator;
    // UI-only — not persisted. The encoded source is just a string either way (a value
    // key or a numeric literal); the backend resolver already treats any segment source
    // it can't match to a value key as a numeric literal, so this only decides which
    // input the dialog shows.
    isNumber?: boolean;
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
    allowBranchBulkActions?: boolean;
    filterField?: string;
    filterMatchType?: string;
    filterValue?: string;
    filterFieldOptions: WorksheetCellConfigOption[];
}

export interface WorksheetCellConfigDialogResult {
    kind: WorksheetCellKind;
    source: string;
    formula: string;
    outputName: string;
    sortByTranAmount: boolean;
    replicateAcrossBranches: boolean;
    filterField: string;
    filterMatchType: string;
    filterValue: string;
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
    filterField: string;
    filterMatchType: string;
    filterValue: string;
    isBulkAddingDerivedBranches: boolean = false;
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
        this.filterField = data.filterField || '';
        this.filterMatchType = data.filterMatchType || 'EQUALS';
        this.filterValue = data.filterValue || '';
        this.sectionSources = this.decodeSectionSources(this.source);
        this.derivedSegments = this.decodeDerivedSource(this.source);
        this.derivedSegments.forEach((segment) => {
            segment.isNumber = this.isNumericLiteral(segment.source);
        });
        if (this.kind === 'derived' && this.derivedSegments.length === 0) {
            this.derivedSegments = [{ source: '' }];
        }
    }

    isNumericLiteral(value: string): boolean {
        const trimmed = (value || '').trim();
        return trimmed !== '' && !Number.isNaN(Number(trimmed));
    }

    toggleDerivedSegmentMode(segment: DerivedSegment): void {
        segment.isNumber = !segment.isNumber;
        segment.source = '';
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
            if (this.sectionSources.length === 0) {
                return false;
            }
            return !this.filterField || !!this.filterValue.trim();
        }
        if (this.kind === 'formula') {
            const formula = (this.formula || '').trim();
            return !!formula && formula.startsWith('=');
        }
        if (this.kind === 'derived') {
            return this.derivedSegments.length > 0
                && this.derivedSegments.every((segment, index) =>
                    !!(segment.source || '').trim()
                    && (!segment.isNumber || this.isNumericLiteral(segment.source))
                    && (index === this.derivedSegments.length - 1 || !!segment.operator)
                );
        }
        return true;
    }

    get canReplicateAcrossBranches(): boolean {
        if (!this.data.allowBranchBulkActions) {
            return false;
        }
        if (this.kind !== 'source' || !this.source) {
            return false;
        }
        if (!this.source.includes('|branchCode=') && !this.source.includes('|branchName=')) {
            return false;
        }
        const baseKey = this.extractBaseKey(this.source);
        return this.data.valueOptions.filter((option) => this.extractBaseKey(option.value) === baseKey).length > 1;
    }

    get canBulkAddDerivedBranches(): boolean {
        return !!this.data.allowBranchBulkActions
            && !this.isBulkAddingDerivedBranches
            && this.kind === 'derived'
            && this.getDerivedBranchOptions().length > 1;
    }

    onKindChange(kind: WorksheetCellKind): void {
        this.kind = kind;
        if (kind !== 'section') {
            this.filterField = '';
            this.filterMatchType = 'EQUALS';
            this.filterValue = '';
        }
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

    onFilterFieldChange(field: string): void {
        this.filterField = field;
        if (!field) {
            this.filterValue = '';
        }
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

    onBulkAddDerivedBranches(): void {
        const branchOptions = this.getDerivedBranchOptions();
        if (branchOptions.length === 0) {
            return;
        }

        this.isBulkAddingDerivedBranches = true;
        setTimeout(() => {
            this.derivedSegments = branchOptions.map((option, index) => ({
                source: option.value,
                operator: index < branchOptions.length - 1 ? 'plus' : undefined
            }));
            this.isBulkAddingDerivedBranches = false;
        });
    }

    onCancel(): void {
        this.dialogRef.close(null);
    }

    onConfirm(): void {
        this.closeWithResult(false);
    }

    onReplicateAcrossBranches(): void {
        this.closeWithResult(true);
    }

    private closeWithResult(replicateAcrossBranches: boolean): void {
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
            sortByTranAmount: this.kind === 'section' ? this.sortByTranAmount : false,
            replicateAcrossBranches,
            filterField: this.kind === 'section' ? this.filterField : '',
            filterMatchType: this.kind === 'section' ? this.filterMatchType : 'EQUALS',
            filterValue: this.kind === 'section' ? this.filterValue.trim() : ''
        } as WorksheetCellConfigDialogResult);
    }

    private extractBaseKey(source: string): string {
        const normalized = (source || '').trim();
        const separatorIndex = normalized.indexOf('|');
        return separatorIndex >= 0 ? normalized.substring(0, separatorIndex) : normalized;
    }

    private isBranchScopedSource(source: string): boolean {
        return source.includes('|branchCode=') || source.includes('|branchName=');
    }

    private getDerivedBranchOptions(): WorksheetCellConfigOption[] {
        const selectedBranchSource = this.derivedSegments.find((segment) => this.isBranchScopedSource(segment.source || ''))?.source
            || '';
        if (!selectedBranchSource) {
            return [];
        }

        const baseKey = this.extractBaseKey(selectedBranchSource);
        return this.data.valueOptions.filter((option) =>
            this.extractBaseKey(option.value) === baseKey && this.isBranchScopedSource(option.value)
        );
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
