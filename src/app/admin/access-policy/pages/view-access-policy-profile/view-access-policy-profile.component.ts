import { Component, ViewChild, DestroyRef, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, NavigationExtras, Router } from '@angular/router';
import { UserService } from 'src/app/data/services/user.service';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { AccessPolicy } from '../../data/access-policy-service/access-policy';
import { ViewDetailsComponent } from 'src/app/shared/components/view-details/view-details.component';
import { identity } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';


export interface ViewColumn {
  label: string;
  field: string;
  type?: 'badge' | 'text' | 'date';
}

export interface ViewAction<T = any> {
  label: string;
  icon: string;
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
  selector: 'app-view-access-policy-profile',
  standalone: false,
  templateUrl: './view-access-policy-profile.component.html',
  styleUrl: './view-access-policy-profile.component.scss',
})
export class ViewAccessPolicyProfileComponent {
  protected readonly permissionsReference = PermissionsReference;
  loading: boolean = false
  accessPolicy: any;
  headerTitle: string = 'Access Policy  Details'
  headerSubtitle: string = 'View Policy configuration'
  entityImageUrl: string = ''
  permissions: any[] = [];
  leftColumnFields: any[] = []
  rightColumnFields: any[] = []
  entityActions: any[] = []
  tabs: ViewTab<any>[] = [];
  filteredModuleTypes: any[] = [];

  page: number = 0;
  size: number = 10;
  direction: string = 'desc';
  sortBy: string = 'id';

  // Track search text for each tab
  modulesSearchText: string = '';
  permissionsSearchText: string = '';
  
  // Track current search term for active tab
  currentSearchTerm: string = '';

  private destroyRef = inject(DestroyRef)
  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private snackbar: SnackbarService,
    private configService: ConfigshandlerService,
    private accessPolicyService: AccessPolicy
  ) { }

  ngOnInit() {
    this.route.queryParams.subscribe(params => {

      //Edit Mode
      if (params.id) {
        this.getAccessPolicyById(params.id)
      }
    })

  }

  getAccessPolicyById(id: string) {
    this.loading = true
    this.accessPolicyService.getAccessPolicy({ policyId: id }, true).subscribe({

      next: (response) => {
        console.log("Access Policy Response", response);
        this.accessPolicy = response?.result
        this.buildView(this.accessPolicy)

        const moduleTab = this.tabs.find(tab => tab.label === 'Modules');
        if (moduleTab) {
          moduleTab.data = this.accessPolicy?.modules
          if (this.viewDetailsComponent?.activeTabIndex === this.tabs.indexOf(moduleTab)) {
            this.viewDetailsComponent.applyFilter();
          }
        }

        const permissionsTab = this.tabs.find(tab => tab.label === 'Permissions');
        if (permissionsTab) {
          permissionsTab.data = this.accessPolicy?.permissions
          if (this.viewDetailsComponent?.activeTabIndex === this.tabs.indexOf(permissionsTab)) {
            this.viewDetailsComponent.applyFilter();
          }
        }
        this.loading = false
      },
      error: (error) => {
        console.log('error loading permissions', error);
        this.loading = false;
      }
    })
  }

  permissionSearch: string;
  totalDataCount: number
  //Search Permissions
  searchPermissions(searchTerm?: string) {
    this.permissionSearch = searchTerm
    console.log('Searching permissions with term:', searchTerm);
    const params = {
      pageNumber: this.page,
      pageSize: this.size,
    };
    if (this.permissionSearch) {
      params['permissionName'] = this.permissionSearch;
    }

    this.accessPolicyService.searchPermissions(params, false).subscribe({
      next: (response) => {
        this.permissions = response.result?.content || [];
        this.totalDataCount = response?.result?.totalElements;

        // Update the permissions tab data with search results
        const permissionsTab = this.tabs.find(tab => tab.label === 'Permissions');
        if (permissionsTab) {
          permissionsTab.data = this.permissions;
          if (this.viewDetailsComponent?.activeTabIndex === this.tabs.indexOf(permissionsTab)) {
            this.viewDetailsComponent.applyFilter();
          }
        }

        console.log('Fetched permissions:', this.permissions);
      },
      error: (error) => {
        console.log('error loading permissions', error);
        this.loading = false;
      }
    });
  }
  selectedPermissions: any[] = [];

  //Search Modules
  searchModuleTypes(searchTerm?: string) {
    const params = {
      page: 0,
      size: 1000,
      direction: this.direction,
      sortBy: this.sortBy,
      keyword: searchTerm ? searchTerm : ''
    }

    this.configService
      .searchAllModuleTypes(params)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({

        next: (res: any) => {
          console.log(res);
          this.filteredModuleTypes = (res?.data || []).map((item: any) => ({
            id: item.id,
            moduleName: item.moduleName, // Use consistent field name
            name: item.moduleName
          }));

          // Update the modules tab data with search results
          const modulesTab = this.tabs.find(tab => tab.label === 'Modules');
          if (modulesTab) {
            modulesTab.data = this.filteredModuleTypes;
            if (this.viewDetailsComponent?.activeTabIndex === this.tabs.indexOf(modulesTab)) {
              this.viewDetailsComponent.applyFilter();
            }
          }

          console.log('Fetched module types:', this.filteredModuleTypes);
        },
        error: (err) => {
          console.log("error loading auto reversal", err);
          this.loading = false;
        }
      });
  }

  onTabSearch(searchTerm: string): void {
    this.currentSearchTerm = searchTerm;
    const activeTab = this.tabs[this.viewDetailsComponent?.activeTabIndex || 0];
    
    if (!activeTab) return;
    
    if (activeTab.label === 'Modules') {
      this.modulesSearchText = searchTerm;
      if (searchTerm && searchTerm.trim()) {
        // Search modules using API
        this.searchModuleTypes(searchTerm);
      } else {
        // Reset to original data
        const modulesTab = this.tabs.find(tab => tab.label === 'Modules');
        if (modulesTab && this.accessPolicy?.modules) {
          modulesTab.data = this.accessPolicy.modules;
          if (this.viewDetailsComponent?.activeTabIndex === this.tabs.indexOf(modulesTab)) {
            this.viewDetailsComponent.applyFilter();
          }
        }
      }
    } else if (activeTab.label === 'Permissions') {
      this.permissionsSearchText = searchTerm;
      if (searchTerm && searchTerm.trim()) {
        // Search permissions using API
        this.searchPermissions(searchTerm);
      } else {
        // Reset to original data
        const permissionsTab = this.tabs.find(tab => tab.label === 'Permissions');
        if (permissionsTab && this.accessPolicy?.permissions) {
          permissionsTab.data = this.accessPolicy.permissions;
          if (this.viewDetailsComponent?.activeTabIndex === this.tabs.indexOf(permissionsTab)) {
            this.viewDetailsComponent.applyFilter();
          }
        }
      }
    }
  }

  buildView(accessPolicy: any) {
    const modulesData = (accessPolicy?.modules || []).map((module: any) => ({
      id: module.id,
      moduleName: module.moduleName || module.name, // Use consistent field name
      name: module.moduleName || module.name
    }));

    this.leftColumnFields = [
      { label: 'Access Policy Name', value: accessPolicy?.policyDetails?.policyName },
    ]

    this.rightColumnFields = [
      { label: 'Access Policy ID', value: accessPolicy?.policyDetails?.id },
    ]

    this.entityActions = [
      { 
        label: 'Edit', 
        icon: 'edit.svg', 
        permission: this.permissionsReference.EDIT_POLICY,
        onClick: () => { 
          this.editAccessPolicy(accessPolicy?.policyDetails?.id) 
        } 
      },
    ]

    this.tabs = [
      {
        label: 'Modules',
        icon: 'gl_icon.svg',
        data: modulesData,
        columns: [
          { label: 'Module Name', field: 'moduleName' },
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            onClick: (row: any) => this.router.navigate(["/admin/configurations/module-types/view/", row.id]),
          }
        ]
      },
      {
        label: 'Permissions',
        icon: 'lock.svg',
        data: [],
        columns: [
          { label: 'Permission Name', field: 'permissionName' },
          { label: 'Permission Description', field: 'permissionDescription' },
        ],
        actions: []
      }
    ]
  }

  editAccessPolicy(accessPolicyId: number) {
    const navigationExtras: NavigationExtras = {
      queryParams: {
        id: accessPolicyId
      }
    }
    this.router.navigate(['/admin/access-policies/manage-access-policy'], navigationExtras)
  }

  back() {
    this.router.navigate(['/admin/access-policies/view'])
  }

}
