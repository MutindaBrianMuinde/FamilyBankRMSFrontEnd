import { Component, OnInit } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { BranchMaintenanceService, BranchMaintenanceConfig } from '../branch-maintenance.service';
import { MatDialog } from '@angular/material/dialog';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { MatchingConfigurationsService, ModuleType } from '../../matching-configurations.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
    selector: 'app-branch-maintenance-list',
    templateUrl: './branch-maintenance-list.component.html',
    styleUrls: ['./branch-maintenance-list.component.sass'],
    standalone: false
})
export class BranchMaintenanceListComponent implements OnInit {
    protected readonly PermissionsReference = PermissionsReference;

    branches: BranchMaintenanceConfig[] = [];
    isLoading = true;
    moduleTypes: ModuleType[] = [];
    
    // Pagination
    totalDataCount: number = 0;
    page: number = 0;
    size: number = 10;
    searchTerm: string = '';
    floatModuleId: number | null = null;

    columns = [
        { label: "#", field: "index" },
        { label: "Branch Name", field: "branchName" },
        { label: "Module Name", field: "moduleTypeName" },
        { label: "Float Code", field: "floatCode" },
        { label: "Float Mpesa Name", field: "floatMpesaName" },
        { label: "Created By", field: "createdBy" },
        { label: "Created At", field: "createdAt", type: "date" },
        {
            label: "Status",
            field: "status",
            type: "badge",
            badgeClass: (row: BranchMaintenanceConfig) => row.status ? 'border-2 border-green-900 text-green-500' : 'border-2 border-red-900 text-red-500',
            badgeText: (row: BranchMaintenanceConfig) => row.status ? 'Active' : 'Inactive'
        }
    ];

    actions = [
        {
            label: "View",
            icon: "visibility",
            permission: this.PermissionsReference.VIEW_FLOAT_BRANCH_CONFIG,
            onClick: (row: BranchMaintenanceConfig) => this.viewBranch(row),
        },
        {
            label: "Edit",
            icon: "edit",
            permission: this.PermissionsReference.EDIT_FLOAT_BRANCH_CONFIG,
            onClick: (row: BranchMaintenanceConfig) => this.editBranch(row),
        },
        {
            label: "Delete",
            icon: "delete",
            color: "warn",
            permission: this.PermissionsReference.DELETE_FLOAT_BRANCH_CONFIG,
            onClick: (row: BranchMaintenanceConfig) => this.deleteBranch(row),
        },
    ];

    tableHeaderButtons = [
        {
            id: "create",
            label: "Add Branch Config",
            icon: "add",
            variant: "gradient",
        },
    ];

    constructor(
        private branchService: BranchMaintenanceService,
        private router: Router,
        private route: ActivatedRoute,
        private notificationService: NotificationService,
        private dialog: MatDialog,
        private matchingService: MatchingConfigurationsService
    ) { }

    ngOnInit(): void {
        this.loadBranches();
    }

    loadBranches(): void {
        this.isLoading = true;

        if (this.floatModuleId) {
            this.fetchBranches(this.floatModuleId);
        } else {
            this.matchingService.getAllModuleTypes().subscribe({
                next: (types) => {
                    this.moduleTypes = types || [];

                    // Find the FLOAT module - adjust based on your actual module name
                    const floatModule = this.moduleTypes.find(mt => 
                        mt.moduleName?.toLowerCase().includes('float') || 
                        mt.name?.toLowerCase().includes('float') ||
                       // mt.moduleName === 'Safaricom_Airtime' || // fallback for your test data
                        mt.id === 1
                    );

                    if (floatModule && floatModule.id) {
                        this.floatModuleId = floatModule.id;
                        this.fetchBranches(this.floatModuleId);
                    } else {
                        this.notificationService.alertError('FLOAT module not found in module types');
                        this.branches = [];
                        this.isLoading = false;
                    }
                },
                error: () => {
                    this.notificationService.alertError('Failed to load module types');
                    this.isLoading = false;
                }
            });
        }
    }

    private fetchBranches(moduleId: number): void {
        this.branchService.getAll(moduleId, this.searchTerm, this.page, this.size).subscribe({
            next: (response) => {
                this.handleBranchesResponse(response);
                this.isLoading = false;
            },
            error: () => {
                this.notificationService.alertError('Failed to load Float branches');
                this.isLoading = false;
            }
        });
    }


    private handleBranchesResponse(response: any): void {
        if (response && response.entity) {
            const entity = response.entity;
            if (Array.isArray(entity)) {
                this.branches = entity;
                this.totalDataCount = entity.length;
            } else if (entity.data && Array.isArray(entity.data)) {
                this.branches = entity.data;
                this.totalDataCount = entity.totalItems || entity.data.length;
            } else if (entity.content && Array.isArray(entity.content)) {
                this.branches = entity.content;
                this.totalDataCount = entity.totalElements || entity.content.length;
            } else {
                this.branches = [];
                this.totalDataCount = 0;
            }
        } else if (Array.isArray(response)) {
            this.branches = response;
            this.totalDataCount = response.length;
        } else {
            this.branches = [];
            this.totalDataCount = 0;
        }

        // Enrich with module names
        this.branches.forEach(branch => {
            const moduleType = this.moduleTypes.find(mt => mt.id === branch.moduleTypeId);
            if (moduleType) {
                (branch as any).moduleTypeName = moduleType.moduleName || moduleType.name || `Module ${branch.moduleTypeId}`;
            } else if (!(branch as any).moduleTypeName) {
                (branch as any).moduleTypeName = `Module ${branch.moduleTypeId}`;
            }
        });
    }

    pageChangeEvent(event: any) {
        this.page = event.pageNumber;
        this.size = event.pageSize;
        this.loadBranches();
    }

    searchEvent(event: any) {
        this.searchTerm = event;
        this.page = 0; // Reset to first page on search
        this.loadBranches();
    }

    onHeaderButton(id: string): void {
        if (id === 'create') {
            this.router.navigate(['add'], { relativeTo: this.route });
        }
    }

    viewBranch(row: BranchMaintenanceConfig): void {
        this.router.navigate(['view', row.id], { relativeTo: this.route });
    }

    editBranch(row: BranchMaintenanceConfig): void {
        this.router.navigate(['edit', row.id], { relativeTo: this.route });
    }

    deleteBranch(row: BranchMaintenanceConfig): void {
        const dialogRef = this.dialog.open(ConfirmDialogComponent, {
            width: "600px",
            data: {
                title: "Delete Branch Maintenance",
                message: `Are you sure you want to delete the branch "${row.branchName}"? This action cannot be undone.`,
                confirmText: "Delete",
                cancelText: "Cancel",
            },
        });

        dialogRef.afterClosed().subscribe((confirmed) => {
            if (confirmed) {
                if (row.id === undefined) return;
                this.branchService.delete(row.id).subscribe({
                    next: () => {
                        this.notificationService.alertSuccess('Branch deleted successfully');
                        this.loadBranches();
                    },
                    error: () => this.notificationService.alertError('Failed to delete branch')
                });
            }
        });
    }
}