import { Component, OnInit } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { SummaryService, SummaryConfig } from '../summary.service';
import { MatDialog } from '@angular/material/dialog';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { MatchingConfigurationsService } from '../../matching-configurations.service';
import { forkJoin } from 'rxjs';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
    selector: 'app-summary-list',
    templateUrl: './summary-list.component.html',
    styleUrls: ['./summary-list.component.sass'],
    standalone: false
})
export class SummaryListComponent implements OnInit {
    protected readonly PermissionsReference = PermissionsReference;
    summaries: SummaryConfig[] = [];
    allSummaries: SummaryConfig[] = [];
    isLoading = true;
    moduleTypes: any[] = [];
    moduleTypeOptions: Array<{ id: number; name: string }> = [];
    selectedModuleTypeId: number | null = null;

    columns = [
        { label: "#", field: "index" },
        { label: "Module Name", field: "moduleTypeName", width: "20ch" },
        { label: "Scope", field: "summaryScopeLabel" },
        { label: "Created By", field: "createdBy" },
        { label: "Created At", field: "createdAt", type: "date" },
        {
            label: "Status",
            field: "isActive",
            type: "badge",
            badgeClass: (row: SummaryConfig) => row.isActive ? 'border-2 border-green-900 text-green-500' : 'border-2 border-red-900 text-red-500',
            badgeText: (row: SummaryConfig) => row.isActive ? 'Active' : 'Inactive'
        }
    ];

    actions = [
        {
            label: "View",
            icon: "visibility",
            permission: this.PermissionsReference.VIEW_SUMMARY_CONFIGURATION,
            onClick: (row: SummaryConfig) => this.viewSummary(row),
        },
        {
            label: "Edit",
            icon: "edit",
            permission: this.PermissionsReference.EDIT_SUMMARY_CONFIGURATION,
            onClick: (row: SummaryConfig) => this.editSummary(row),
        },
        {
            label: "Delete",
            icon: "delete",
            color: "warn",
            permission: this.PermissionsReference.DELETE_SUMMARY_CONFIGURATION,
            onClick: (row: SummaryConfig) => this.deleteSummary(row),
        },
    ];

    tableHeaderButtons = [
        {
            id: "create",
            label: "Add Summary Config",
            icon: "add",
            variant: "gradient",
        },
    ];

    constructor(
        private summaryService: SummaryService,
        private router: Router,
        private route: ActivatedRoute,
        private notificationService: NotificationService,
        private dialog: MatDialog,
        private matchingService: MatchingConfigurationsService
    ) { }

    ngOnInit(): void {
        this.loadSummaries();
    }

    loadSummaries(): void {
        this.isLoading = true;

        // Fetch both summaries and module types in parallel
        forkJoin({
            summaries: this.summaryService.getAll(0, 100),
            moduleTypes: this.matchingService.getAllModuleTypes()
        }).subscribe({
            next: ({ summaries, moduleTypes }) => {
                console.log('Summary list response:', summaries);
                console.log('Module types:', moduleTypes);

                // Store module types (getAllModuleTypes returns ModuleType[] directly)
                this.moduleTypes = moduleTypes;
                this.moduleTypeOptions = (this.moduleTypes || [])
                    .filter((moduleType: any) => moduleType.status === true && moduleType.processType === 'RECONCILIATION')
                    .map((moduleType: any) => ({
                        id: moduleType.id,
                        name: moduleType.moduleName || moduleType.name || `Module ${moduleType.id}`
                    }));

                // Handle EntityResponse structure: { statusCode, message, entity: [...] }
                if (summaries && summaries.entity) {
                    if (Array.isArray(summaries.entity)) {
                        this.summaries = summaries.entity;
                    } else if (summaries.entity.content && Array.isArray(summaries.entity.content)) {
                        // Fallback for paginated response
                        this.summaries = summaries.entity.content;
                    } else {
                        this.summaries = [];
                    }
                } else if (Array.isArray(summaries)) {
                    this.summaries = summaries;
                } else {
                    this.summaries = [];
                }

                // Enrich summaries with module type names
                this.summaries.forEach(summary => {
                    const moduleType = this.moduleTypes.find(mt => mt.id === summary.moduleTypeId);
                    if (moduleType) {
                        summary.moduleTypeName = moduleType.moduleName || moduleType.name || `Module ${summary.moduleTypeId}`;
                    } else if (!summary.moduleTypeName) {
                        summary.moduleTypeName = `Module ${summary.moduleTypeId}`;
                    }
                    summary.summaryScopeLabel = this.formatSummaryScopeLabel(summary, moduleType);
                });

                this.allSummaries = [...this.summaries];
                this.applyModuleFilter();

                console.log('Enriched summaries:', this.summaries);
                this.isLoading = false;
            },
            error: (err) => {
                console.error('Error loading summaries:', err);
                this.notificationService.alertError('Failed to load summaries');
                this.isLoading = false;
            }
        });
    }

    onHeaderButton(id: string): void {
        if (id === 'create') {
            this.router.navigate(['add'], { relativeTo: this.route });
        }
    }

    viewSummary(row: SummaryConfig): void {
        this.router.navigate(['view', row.id], { relativeTo: this.route });
    }

    editSummary(row: SummaryConfig): void {
        this.router.navigate(['edit', row.id], { relativeTo: this.route });
    }

    deleteSummary(row: SummaryConfig): void {
        const dialogRef = this.dialog.open(ConfirmDialogComponent, {
            width: "820px",
            maxWidth: "calc(100vw - 32px)",
            maxHeight: "85vh",

            panelClass: "confirm-dialog-panel",

            autoFocus: false,
            restoreFocus: true,
            disableClose: false,

            data: {
                title: "Delete Summary",
                message: `
            Are you sure you want to delete
            "<strong>${row.moduleTypeName}</strong>"?
            This will delete the configuration from the system. Please ensure you
            no longer need this configuration before proceeding.
          `,
                confirmText: "Delete",
                cancelText: "Cancel",
            },
        });

        dialogRef.afterClosed().subscribe((confirmed) => {
            if (confirmed) {
                this.summaryService.delete(row.id).subscribe({
                    next: () => {
                        this.notificationService.alertSuccess('Summary deleted successfully');
                        this.loadSummaries();
                    },
                    error: () => this.notificationService.alertError('Failed to delete summary')
                });
            }
        });
    }

    onModuleTypeFilterChange(moduleTypeId: number | null): void {
        this.selectedModuleTypeId = moduleTypeId;
        this.applyModuleFilter();
    }

    private formatSummaryScopeLabel(summary: SummaryConfig, moduleType: any): string {
        const scope = (summary.summaryScope || 'GENERAL').toString().toUpperCase();
        const branchMode = (summary.branchMode || 'ACCUMULATED').toString().toUpperCase();
        const reconType = (moduleType?.reconType || '').toString().toUpperCase();
        const baseScope = scope === 'PER_GL' ? 'Per GL' : 'General';

        if (reconType !== 'BRANCH') {
            return baseScope;
        }

        const branchModeLabel = branchMode === 'PER_BRANCH' ? 'Per Branch' : 'Accumulated';
        return `${baseScope} - ${branchModeLabel}`;
    }

    private applyModuleFilter(): void {
        if (this.selectedModuleTypeId === null) {
            this.summaries = [...this.allSummaries];
            return;
        }

        this.summaries = this.allSummaries.filter(
            (summary) => Number(summary.moduleTypeId) === Number(this.selectedModuleTypeId)
        );
    }
}
