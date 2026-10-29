import { Component, OnInit } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { BranchMaintenanceService, BranchMaintenanceConfig } from '../branch-maintenance.service';
import { MatDialog } from '@angular/material/dialog';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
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
    
    // Pagination
    totalDataCount: number = 0;
    page: number = 0;
    size: number = 10;
    searchTerm: string = '';
    floatModuleId: number | null = null;
    floatModuleName: string = '';

    columns = [
        { label: "#", field: "index" },
        { label: "Branch Code", field: "branchCode" },
        { label: "Branch Name", field: "branchName" },
        { label: "Float Code", field: "floatCode" },
        { label: "Float Mpesa Name", field: "floatMpesaName" },
        { label: "Float EXT Count", field: "floatExtCount" },
        { label: "Super Agency Code", field: "superAgencyCode" },
        { label: "Super Agency Mpesa Name", field: "superAgencyMpesaName" },
        { label: "SA EXT Count", field: "superAgencyExtCount" },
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
        private dialog: MatDialog
    ) { }

    ngOnInit(): void {
        this.loadFloatModule();
    }

  
    loadFloatModule(): void {
        this.isLoading = true;
        
        this.branchService.getFloatModule().subscribe({
            next: (module) => {
                if (module && module.id) {
                    this.floatModuleId = module.id;
                    this.floatModuleName = module.moduleName;
                    this.loadBranches();
                } else {
                    this.notificationService.alertError('FLOAT module not found. Please configure a module with ReconType=FLOAT.');
                    this.branches = [];
                    this.isLoading = false;
                }
            },
            error: (err) => {
                console.error('Failed to load Float module:', err);
                this.notificationService.alertError('Failed to load Float module. Please check module configuration.');
                this.branches = [];
                this.isLoading = false;
            }
        });
    }

    loadBranches(): void {
        if (!this.floatModuleId) {
            this.loadFloatModule();
            return;
        }
        
        this.isLoading = true;
        this.branchService.getAll(this.floatModuleId, this.searchTerm, this.page, this.size).subscribe({
            next: (response) => {
                this.handleBranchesResponse(response);
                this.isLoading = false;
            },
            error: (err) => {
                console.error('Failed to load branches:', err);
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

        // Add module name and EXT counts to each branch for display
        this.branches.forEach(branch => {
            if (!(branch as any).moduleTypeName) {
                (branch as any).moduleTypeName = this.floatModuleName || `Module ${branch.moduleTypeId}`;
            }
            // Add EXT counts for display in the list
            (branch as any).floatExtCount = branch.floatExtEntries?.length || 0;
            (branch as any).superAgencyExtCount = branch.superAgencyExtEntries?.length || 0;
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