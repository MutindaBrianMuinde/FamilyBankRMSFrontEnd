import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, NavigationExtras, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { RoleService } from '../../data/services/role.service';
import { MatDialog } from '@angular/material/dialog';
import { UpdateRoleComponent } from '../update-role/update-role.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-view-role',
  standalone: false,
  templateUrl: './view-role.component.html',
  styleUrl: './view-role.component.sass'
})
export class ViewRoleComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  private subject = new Subject<void>();
  role: any;
  loading = true;

  headerTitle = 'Role Details';
  headerSubtitle = 'View role configuration';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private roleService: RoleService,
    private snackbar: SnackbarService,
    private dialog: MatDialog
  ) { }

  ngOnInit(): void {
    this.route.params.pipe(takeUntil(this.subject)).subscribe(params => {
      const id = Number(params['id']);
      if (id) this.loadRole(id);
    });
  }

  loadRole(id: number): void {
    this.loading = true;
    this.roleService.getRoleById(id)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          this.role = res?.role;
          this.buildView(this.role);
          this.loading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load role: ' + err.message);
          this.loading = false;
        }
      });
  }

  transformStatus(value: any): string {
    if (value === 1 || value === '1' || value === true || value === 'true') return 'Active';
    if (value === 0 || value === '0' || value === false || value === 'false') return 'Inactive';
    if (value === 'pending') return 'Pending';
    return value ?? '-';
  }

  buildView(data: any): void {
    this.leftColumnFields = [
      { label: 'Role Name', value: data.name },
      { label: 'Status', value: this.transformStatus(data.status) }
    ];

    this.rightColumnFields = [
      { label: 'Created On', value: new Date(data.creationDate).toLocaleDateString() },
      { label: 'Last Updated', value: new Date(data.updateDate).toLocaleDateString() }
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_ROLE,
        onClick: () => this.editRole(this.role.id)
      }
    ];

    this.tabs = [
      {
        label: 'Access Policies',
        icon: 'access_rights_icon.svg',
        data: data.policyDetails ?? [],
        columns: [
          { label: 'Policy Name', field: 'policyName' },
          { label: 'Policy Description', field: 'policyDescription' },
        ],
          actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_POLICY,
            onClick: (row: any) => {
              this.viewPolicy(row.id);},
          }
        ]
      }
    ];
  }

  //temp view policy route
  viewPolicy(policyId: number){
    const navigationExtras: NavigationExtras = {
      queryParams: {
        id: policyId
      }
    }
    this.router.navigate(["/admin/access-policies/view-access-policy"], navigationExtras);
  }

  back(): void {
    this.router.navigate(['/admin/roles/view']);
  }

  editRole(id: number): void {
    if (!this.role) return;

    this.router.navigate(['/admin/roles/edit', id], {
      state: {
        function_type: 'UPDATE',
        data: this.role
      }
    });
  }

  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }
}
