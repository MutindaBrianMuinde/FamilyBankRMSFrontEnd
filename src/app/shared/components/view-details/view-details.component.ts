import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { PermissionsReference, Permission } from 'src/app/data/types/permissions-reference';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';
import { AccessPolicy } from 'src/app/admin/access-policy/data/access-policy-service/access-policy';

export interface ViewColumn {
  label: string;
  field: string;
  type?: 'badge' | 'text' | 'date';
}

export interface ViewAction<T = any> {
  label: string;
  icon: string;
  permission?: Permission;
  onClick: (row: T) => void;
  show?: (row: T) => boolean;
}

export interface ViewTab<T = any> {
  label: string;
  icon?: string;
  data: T[];
  columns: ViewColumn[];
  actions?: ViewAction<T>[];
  pageSizeOptions?: number[];
}

@Component({
  selector: 'app-view-details',
  standalone: false,
  templateUrl: './view-details.component.html',
  styleUrl: './view-details.component.scss'
})
export class ViewDetailsComponent<T = any> implements OnInit {
  protected readonly permissionsReference = PermissionsReference;
  
  @Input() userPermissions: any[] = [];
  @Input() headerTitle!: string;
  @Input() isLoading = false;
  @Input() headerSubtitle?: string;
  @Input() backButtonLabel: string = 'Back';
  @Input() backButtonClick: () => void = () => { };
  @Input() noRecordsMessage = 'No records available at the moment.';

  @Input() leftColumnFields: { label: string; value: string; clickable?: boolean; onClick?: () => void }[] = [];
  @Input() rightColumnFields: { label: string; value: string; clickable?: boolean; onClick?: () => void }[] = [];

  @Input() entityName?: string;
  @Input() showSearch = false;
  @Input() entityStatus?: string | boolean | number;
  @Input() entityImage?: string;
  @Input() entityActions?: {
    label: string;
    icon: string;
    permission?: Permission;
    variant?: 'primary' | 'danger';
    onClick: () => void
  }[] = [];

  @Input() moduleFeatures?: {
    leftColumn: { label: string; value: string; clickable?: boolean; onClick?: () => void }[];
    rightColumn: { label: string; value: string; clickable?: boolean; onClick?: () => void }[];
  };
  @Input() moduleFeaturesTitle?: string;

  @Input() tabs: ViewTab<T>[] = [];
  searchText: string = '';

  @Output() search = new EventEmitter<string>();
  @Output() tabSearch = new EventEmitter<{ tabIndex: number; searchText: string }>();
  @Output() paginationChange = new EventEmitter<{ pageNumber: number; pageSize: number }>();

  activeTabIndex = 0;

  filteredData: any[] = [];
  pagedData: any[] = [];

  page = 1;
  pageSize = 5;
  pageIndex = 0;
  rowsPerPage = 5;
  rowsPerPageOptions = [5, 10, 20, 50, 100];

  constructor(
    private tokenStorage: TokenStorageService,
     private accessPolicy: AccessPolicy, 
  ) {
  }

  ngOnInit(): void {
    this.setPageSize();
    window.addEventListener('resize', () => this.setPageSize());
    
    if (!this.userPermissions || this.userPermissions.length === 0) {
      this.userPermissions = this.tokenStorage.getPolicies();
    }
    if (this.tabs.length > 0) {
      this.applyFilter();
    }
  }

  setPageSize() {
    const height = window.innerHeight;

    if (height > 1200) {
      this.pageSize = 20;
    } else if (height > 900) {
      this.pageSize = 15;
    } else {
      this.pageSize = 10;
    }

    this.updatePagedData();
  }

  updatePagedData() {
    const start = this.pageIndex * this.pageSize;
    this.pagedData = this.filteredData.slice(start, start + this.pageSize);
  }

  applyFilter(searchText: string = '') {
    const term = searchText?.trim().toLowerCase();

    if (!this.tabs.length) return;

    const activeData = this.tabs[this.activeTabIndex]?.data || [];

    if (!term) {
      this.filteredData = [...activeData];
    } else {
      this.filteredData = activeData.filter(row =>
        Object.values(row).some(value =>
          String(value).toLowerCase().includes(term)
        )
      );
    }

    this.pageIndex = 0;
    this.updatePagedData();
  }

  onSearch(): void {
    this.pageIndex = 0;
    // Emit both general search and tab-specific search
    this.search.emit(this.searchText);
    this.tabSearch.emit({ tabIndex: this.activeTabIndex, searchText: this.searchText });
  }

  clearSearch() {
    this.searchText = '';
    this.search.emit('');
    this.tabSearch.emit({ tabIndex: this.activeTabIndex, searchText: '' });
  }

  get totalPages(): number[] {
    return Array.from(
      { length: Math.ceil(this.filteredData.length / this.pageSize) },
      (_, i) => i
    );
  }

  get pageStart(): number {
    return this.filteredData.length ? this.pageIndex * this.pageSize + 1 : 0;
  }

  get pageEnd(): number {
    return Math.min((this.pageIndex + 1) * this.pageSize, this.filteredData.length);
  }

  setRowsPerPage(n: number) {
    this.rowsPerPage = n;
    this.pageSize = n;
    this.pageIndex = 0;
    this.updatePagedData();
  }

  goToPage(index: number): void {
    this.pageIndex = index;
    this.updatePagedData();
  }

  prevPage(): void {
    if (this.pageIndex > 0) {
      this.pageIndex--;
      this.updatePagedData();
    }
  }

  nextPage(): void {
    if (this.pageIndex < this.totalPages.length - 1) {
      this.pageIndex++;
      this.updatePagedData();
    }
  }

  updateTabData(label: string, data: any[]) {
    const tab = this.tabs.find(t => t.label === label);
    if (!tab) return;
    tab.data = data;
    if (this.activeTabIndex === this.tabs.indexOf(tab)) {
      this.applyFilter();
    }
  }

  get displayStatus(): string | undefined {
    if (this.entityStatus === undefined || this.entityStatus === null) return undefined;

    if (
      this.entityStatus === 'APPROVED' ||
      this.entityStatus === 'Active' ||
      this.entityStatus === 'true' ||
      this.entityStatus === true ||
      this.entityStatus === '1' ||
      this.entityStatus === 1
    ) return 'Active';
    if (this.entityStatus === 'SUCCESS') return 'Success';
    if (this.entityStatus === 'FAILED') return 'Failed';
    if (
      this.entityStatus === 'PENDING_APPROVAL' ||
      this.entityStatus === 'REJECTED' ||
      this.entityStatus === 'Inactive' ||
      this.entityStatus === 'false' ||
      this.entityStatus === false ||
      this.entityStatus === '0' ||
      this.entityStatus === 0
    ) return 'Inactive';

    return String(this.entityStatus);
  }

  switchTab(index: number) {
    this.activeTabIndex = index;
    this.pageIndex = 0;
    this.applyFilter();
  }

  // transformStatus(value: any): string {
  //   if (value === true || value === 'true') return 'Active';
  //   if (value === false || value === 'false') return 'Inactive';
  //   if (value === 'pending') return 'Pending';
  //   return value ?? '-';
  // }

  transformStatus(value: any): string {
    if (value === 'Active' ||value === 1 || value === '1' || value === true || value === 'true') return 'Active';
    if (value === 'Inactive' || value === 0 || value === '0' || value === false || value === 'false') return 'Inactive';
    if (value === 'APPROVED') return 'Approved';
    if (value === 'COMPLETED') return 'Completed';
    if (value === 'PENDING_APPROVAL') return 'Pending';
    if (value === 'REJECTED') return 'Rejected';
    if (value === 'FAILED') return 'Failed';
    if (value === 'SUCCESS') return 'Success';
    if (value === 'Locked' || value === 'LOCKED') return 'Locked';
  }
  getFieldValue(row: any, field: string): any {
    if (!field || !row) return '-';

    // Simple field access (no dots in field name)
    if (!field.includes('.')) {
      return row[field] ?? '-';
    }

    // Nested field access (e.g., 'glMaintenance.glName')
    // Split by dots and traverse the object path
    const value = field.split('.').reduce((obj, key) => obj?.[key], row);
    return value ?? '-';
  }

  getActionLabel(icon: string): string {
    const map: Record<string, string> = {
      visibility: 'View',
      edit: 'Edit',
      delete: 'Delete',
      lock: 'Lock',
      lock_open: 'Unlock',
      block: 'Block',
      check_circle: 'Activate',
    };
    return map[icon] || '';
  }

  /**
   * Get all permission names from user permissions
   */
  private getUserPermissionNames(): string[] {
    return this.userPermissions
      .flatMap((policy: any) => policy.permissions || [])
      .map((perm: any) => perm.permissionName);
  }

  /**
   * Filter visible actions based on permissions and show condition
   */
  getVisibleActions(actions: ViewAction[], row?: any): ViewAction[] {
    if (!actions || actions.length === 0) return [];
    
    const userPermissionNames = this.getUserPermissionNames();

    return actions.filter(action => {
      const passesShow = !action.show || action.show(row);
      const passesPermission = !action.permission || userPermissionNames.includes(action.permission);
      return passesShow && passesPermission;
    });
  }

  /**
   * Check if any actions are visible for a given tab
   */
  hasAnyVisibleActions(tab: ViewTab): boolean {
    if (!tab.actions || tab.actions.length === 0) return false;
    
    const userPermissionNames = this.getUserPermissionNames();

    return tab.actions.some(action => 
      !action.permission || userPermissionNames.includes(action.permission)
    );
  }
}
