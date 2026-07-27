import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { SummaryService, SummaryConfig } from '../summary.service';
import { MatchingConfigurationsService } from '../../matching-configurations.service';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
    selector: 'app-view-summary',
    standalone: false,
    templateUrl: './view-summary.component.html',
    styleUrls: ['./view-summary.component.sass']
})
export class ViewSummaryComponent implements OnInit, OnDestroy {
    protected readonly permissionsReference = PermissionsReference;
    private destroy$ = new Subject<void>();
    summaryConfig!: SummaryConfig;
    loading = true;
    moduleTypeName: string = 'N/A';

    headerTitle = 'Summary Configuration Details';
    headerSubtitle = 'View summary configuration attributes and tree';

    leftColumnFields: any[] = [];
    rightColumnFields: any[] = [];
    entityActions: any[] = [];
    tabs: ViewTab<any>[] = [];

    @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private summaryService: SummaryService,
        private matchingService: MatchingConfigurationsService,
        private notificationService: NotificationService
    ) { }

    ngOnInit(): void {
        const id = Number(this.route.snapshot.paramMap.get('id'));
        if (id) {
            this.loadSummary(id);
        }
    }

    loadSummary(id: number): void {
        this.summaryService.getById(id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (res) => {
                    this.summaryConfig = res;
                    this.loadModuleType(res.moduleTypeId);
                },
                error: (err) => {
                    this.notificationService.alertError('Failed to load summary config: ' + err.message);
                    this.loading = false;
                }
            });
    }

    loadModuleType(id: number): void {
        this.matchingService.getAllModuleTypes(0, 1000)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (types) => {
                    const type = types.find(t => t.id === id);
                    this.moduleTypeName = type ? type.name : `ID: ${id}`;
                    this.buildView();
                    this.loading = false;
                },
                error: () => {
                    this.buildView();
                    this.loading = false;
                }
            });
    }

    buildView(): void {
        const data = this.summaryConfig;

        // Parse computation tree if it's a string, otherwise use as is
        let tree: any = {};
        if (data.summaryComputationTree) {
            try {
                tree = typeof data.summaryComputationTree === 'string'
                    ? JSON.parse(data.summaryComputationTree)
                    : data.summaryComputationTree;
            } catch (e) {
                console.error('Error parsing computation tree', e);
            }
        }

        let balances = [];
        let statuses = [];
        let computations = [];
        let displayColumns = [];

        if (tree && typeof tree === 'object' && !Array.isArray(tree)) {
            balances = tree.balances || data.balances || [];
            statuses = tree.statuses || data.statuses || [];
            displayColumns = (tree.displayColumns || []).map((column: any) => ({
                ...column,
                columnType: (column?.type || 'field') === 'template' ? 'Custom' : 'Field',
                displayLabel: (column?.type || 'field') === 'template'
                    ? (column?.template || '')
                    : `${column?.label || column?.field} (${column?.field})`
            }));

            if (tree.calculations) {
                computations = tree.calculations;
            } else {
                // Reconstruct from flattened format
                computations = this.reconstructCalculationsFromFlat(tree);
            }
        } else if (Array.isArray(tree)) {
            computations = tree;
            balances = data.balances || [];
            statuses = data.statuses || [];
        }

        this.leftColumnFields = [
            { label: 'Module Type', value: this.moduleTypeName },
            { label: 'Created By', value: data.createdBy || 'N/A' },
        ];

        this.rightColumnFields = [
            { label: 'Created At', value: data.createdAt ? new Date(data.createdAt).toLocaleDateString() : 'N/A' },
            { label: 'Status', value: data.isActive ? 'Active' : 'Inactive' },
        ];

        this.entityActions = [
            {
                label: 'Edit',
                icon: 'edit.svg',
                permission: this.permissionsReference.EDIT_SUMMARY_CONFIGURATION,
                onClick: () => this.editSummary()
            }
        ];

        this.tabs = [
            {
                label: 'Balances',
                icon: 'gl_icon.svg',
                data: balances,
                columns: [
                    { label: 'Type', field: 'type' },
                    { label: 'Source', field: 'from' }
                ]
            },
            {
                label: 'Statuses',
                icon: 'rules_icon.svg',
                data: statuses,
                columns: [
                    { label: 'Status By', field: 'statusName' },
                    { label: 'From', field: 'from' }
                ]
            },
            {
                label: 'Display Columns',
                icon: 'rules_icon.svg',
                data: displayColumns,
                columns: [
                    { label: 'Type', field: 'columnType' },
                    { label: 'Header Label', field: 'label' },
                    { label: 'Transaction Field', field: 'field' },
                    { label: 'Preview', field: 'displayLabel' }
                ]
            },
            {
                label: 'Calculations',
                icon: 'recon_icon.svg',
                data: computations.map((c: any, index: number) => ({
                    step: `Step ${index + 1}`,
                    resultName: c.computed_name || c.computedValueName,
                    operands: this.formatCalculation(c)
                })),
                columns: [
                    { label: 'Step', field: 'step' },
                    { label: 'Calculation', field: 'operands' },
                    { label: 'Result Name', field: 'resultName' }
                ]
            }
        ];
    }

    private reconstructCalculationsFromFlat(tree: any): any[] {
        const calculations: any[] = [];
        let i = 1;
        let currentOperands: any[] = [];

        // This is a simplified version of reconstructCalculationsFromFlat to get viewing data
        if (tree[`value_${i}`]) {
            currentOperands.push({ source: tree[`value_${i}`] });
        }

        while (tree[`operator_${i}`] && tree[`value_${i + 1}`]) {
            const op = tree[`operator_${i}`];
            const nextSource = tree[`value_${i + 1}`];

            if (currentOperands.length > 0) {
                currentOperands[currentOperands.length - 1].operator = op;
            }

            currentOperands.push({ source: nextSource });

            const computedName = tree[`computed_value_name_${i}`];
            // If this isn't an intermediate name (simple heuristic), it's a step boundary
            if (computedName && !computedName.startsWith('intermediate_')) {
                calculations.push({
                    expression: this.buildExpressionFromOperands(currentOperands),
                    computed_name: computedName
                });
                currentOperands = [{ source: computedName }];
            }
            i++;
        }
        return calculations;
    }

    formatCalculation(calculation: any): string {
        if (calculation?.expression) {
            return this.formatExpressionGroup(calculation.expression);
        }
        return this.formatOperands(calculation?.operands || []);
    }

    formatOperands(operands: any[]): string {
        if (!operands) return 'N/A';
        return this.formatExpressionGroup(this.buildExpressionFromOperands(operands));
    }

    private buildExpressionFromOperands(operands: any[]): any {
        const items: any[] = [];
        (operands || []).forEach((operand, index) => {
            if (operand?.source) {
                items.push({ type: 'source', source: operand.source });
            }
            if (index < operands.length - 1 && operand?.operator && operand.operator !== 'ASSIGN_RESULT') {
                items.push({ type: 'operator', operator: operand.operator });
            }
        });
        return { type: 'group', items };
    }

    private formatExpressionGroup(group: any): string {
        if (!group?.items) return 'N/A';
        return group.items.map((item: any) => {
            if (item.type === 'group') {
                return `(${this.formatExpressionGroup(item)})`;
            }
            if (item.type === 'operator') {
                return item.operator === 'plus' ? '+' : item.operator === 'minus' ? '-' : item.operator === 'multiple' ? '×' : '÷';
            }
            return this.formatSource(item.source);
        }).join(' ');
    }

    private formatSource(source: string): string {
        return (source || '')
            .replace(/_/g, ' ')
            .replace(/\b\w/g, (letter: string) => letter.toUpperCase())
            .trim();
    }

    editSummary(): void {
        if (!this.summaryConfig) return;
        this.router.navigate(['/admin/configurations/summary/edit', this.summaryConfig.id]);
    }

    back(): void {
        this.router.navigate(['/admin/configurations/summary']);
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }
}
