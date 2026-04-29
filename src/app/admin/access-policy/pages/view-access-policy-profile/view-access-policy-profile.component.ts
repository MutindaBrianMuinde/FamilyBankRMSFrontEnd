import { Component, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, NavigationExtras, Router } from '@angular/router';
import { UserService } from 'src/app/data/services/user.service';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { AccessPolicy } from '../../data/access-policy-service/access-policy';
import { ViewDetailsComponent } from 'src/app/shared/components/view-details/view-details.component';
import { identity } from 'rxjs';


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

  loading: boolean = false
  accessPolicy: any;
  headerTitle: string = 'Access Policy  Details'
  headerSubtitle: string = 'View Policy configuration'
  entityImageUrl: string = ''
  leftColumnFields: any[] = []
  rightColumnFields: any[] = []
  entityActions: any[] = []
  tabs: ViewTab<any>[] = [];

  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private snackbar: SnackbarService,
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


  buildView(accessPolicy: any) {

    this.leftColumnFields = [
      { label: 'Access Policy Name', value: accessPolicy?.policyDetails?.policyName },
    ]

    this.rightColumnFields = [
      { label: 'Access Policy ID', value: accessPolicy?.policyDetails?.id },
    ]

    this.entityActions = [
      { label: 'Edit', icon: 'edit.svg', onClick: () => { this.editAccessPolicy(accessPolicy?.policyDetails?.id) } },
    ]

    this.tabs = [
      {
        label: 'Modules',
        icon: 'gl_icon.svg',
        data: [],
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
