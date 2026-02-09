import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { SummaryConfig, SummaryService } from '../summary.service';
import { MatchingConfigurationsService } from '../../matching-configurations.service';
import { NotificationService } from 'src/app/data/services/notification.service';

@Component({
    selector: 'app-view-summary-dialog',
    templateUrl: './view-summary-dialog.component.html',
    styleUrls: ['./view-summary-dialog.component.scss'],
    standalone: false
})
export class ViewSummaryDialogComponent implements OnInit {
    summaryConfig: SummaryConfig;
    moduleTypeName: string = 'Loading...';

    balanceColumns = [
        { label: 'Type', field: 'type' },
        { label: 'From', field: 'from' }
    ];

    statusColumns = [
        { label: 'Status By', field: 'statusText' }, // Enriched for display
        { label: 'From', field: 'from' }
    ];

    constructor(
        public dialogRef: MatDialogRef<ViewSummaryDialogComponent>,
        private summaryService: SummaryService,
        private matchingService: MatchingConfigurationsService,
        @Inject(MAT_DIALOG_DATA) public data: { id: number },
        private notificationService: NotificationService
    ) {
        this.summaryConfig = { id: data.id, moduleTypeId: 0, balances: [], statuses: [] };
    }

    ngOnInit(): void {
        this.loadData();
    }

    loadData(): void {
        if (this.data.id) {
            this.summaryService.getById(this.data.id).subscribe({
                next: (data) => {
                    this.summaryConfig = data;
                    if (data.summaryComputationTree) {
                        try {
                            const tree = typeof data.summaryComputationTree === 'string'
                                ? JSON.parse(data.summaryComputationTree)
                                : data.summaryComputationTree;

                            if (tree && typeof tree === 'object' && !Array.isArray(tree)) {
                                this.summaryConfig.balances = tree.balances || [];
                                this.summaryConfig.statuses = tree.statuses || [];
                                const calcs = tree.calculations || [];
                                this.summaryConfig.summaryComputationTree = calcs.map((c: any) => ({
                                    operands: c.operands,
                                    computed_name: c.computed_name || c.computedValueName
                                }));
                            } else if (Array.isArray(tree)) {
                                this.summaryConfig.summaryComputationTree = tree.map((c: any) => ({
                                    operands: c.operands,
                                    computed_name: c.computed_name || c.computedValueName
                                }));
                            }
                        } catch (e) {
                            console.error('Error parsing summary tree', e);
                        }
                    }
                    this.enrichStatusData();
                    this.loadModuleName(data.moduleTypeId);
                },
                error: () => {
                    this.notificationService.alertError('Failed to load summary details');
                    this.dialogRef.close();
                }
            });
        }
    }

    loadModuleName(typeId: number): void {
        if (!typeId) return;
        this.matchingService.getAllModuleTypes(0, 1000, "id", "asc").subscribe({
            next: (types) => {
                const module = types.find(t => t.id == typeId);
                this.moduleTypeName = module ? module.name : 'Unknown Module';
                if (this.summaryConfig) {
                    this.summaryConfig.moduleTypeName = this.moduleTypeName;
                }
            }
        });
    }

    formatSource(source: string): string {
        if (!source) return '';
        return source.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    }

    enrichStatusData(): void {
        if (this.summaryConfig.statuses) {
            this.summaryConfig.statuses = this.summaryConfig.statuses.map(s => {
                let statusText = 'Unknown';
                // Simple mapping for demo match with Add component
                switch (Number(s.statusId)) {
                    case 1: statusText = 'Unmatched'; break;
                    case 2: statusText = 'Matched'; break;
                    case 3: statusText = 'Suggested'; break;
                }
                return { ...s, statusText };
            });
        }
    }
}
