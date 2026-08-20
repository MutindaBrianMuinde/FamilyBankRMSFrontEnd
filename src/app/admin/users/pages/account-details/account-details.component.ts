import { Component, ElementRef, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { ActivatedRoute, NavigationExtras, Router } from '@angular/router';
import { Subject, takeUntil, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { UserService } from 'src/app/data/services/user.service';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { UpdateAccountComponent } from '../update-account/update-account.component';
import { MatDialog, MatDialogConfig } from '@angular/material/dialog';
import { AuditService } from 'src/app/admin/dashboard/auditing/services/audit.service';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { RoleService } from 'src/app/admin/roles/data/services/role.service';

@Component({
  selector: 'app-account-details',
  templateUrl: './account-details.component.html',
  styleUrls: ['./account-details.component.scss'],
  standalone: false
})
export class AccountDetailsComponent {
  protected readonly permissionsReference = PermissionsReference;
  private subject = new Subject<void>();
  user: any;
  subsidiary!: any;
  loading = true;

  page: number = 0;
  size: number = 10;
  sortBy: string = "";
  direction: string = "desc";

  subsidiaries: any[] = [];
  moduleTypes: any[] = [];
  glAccounts: any[] = [];
  reconTypes: any[] = [];
  isLoading = true;
  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator, { static: true }) paginator: MatPaginator;
  @ViewChild(MatSort, { static: true }) sort: MatSort;
  @ViewChild("filter", { static: true }) filter: ElementRef;

  headerTitle = 'User Details';
  headerSubtitle = 'View user configuration';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private userService: UserService,
    private snackbar: SnackbarService,
    private dialog: MatDialog,
    private _auditService: AuditService,
    private subsidiaryService: ConfigshandlerService,
    private roleService: RoleService,
  ) { }

  ngOnInit(): void {
    this.route.params.pipe(takeUntil(this.subject)).subscribe(params => {
      const id = Number(params['id']);
      if (id) {
        this.loadUser(id);
        this.loadAllSubsidiaries(this.page, this.size, this.sortBy, this.direction);
      }
    });
  }

  loadAuditsForUser(date: string): void {
    if (!this.user?.email) return;

    this._auditService.getAllByDate(date, 0, 1000, 'id', 'desc')
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          const userAudits = (res.result?.data || []).filter(
            (audit: any) => audit.userEmail === this.user.email
          );
          const mappedAudits = userAudits.map(audit => ({
            action: audit.activity,
            moduleType: audit.moduleType,
            status: audit.status,
            performedBy: audit.userEmail,
            timestamp: new Date(audit.timestamp).toLocaleString(),
            ipAddress: audit.ipAddress,
            endpoint: audit.endpoint
          }));
          const auditTab = this.tabs.find(tab => tab.label === 'Audit Trail');
          if (auditTab) {
            auditTab.data = mappedAudits;
            if (this.viewDetailsComponent?.activeTabIndex === this.tabs.indexOf(auditTab)) {
              this.viewDetailsComponent.applyFilter();
            }
          }
          this.isLoading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load audit logs: ' + err.message);
          this.isLoading = false;
        }
      });
  }


  loadUser(id: number): void {
    this.loading = true;
    this.userService.getUserById(id)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          this.user = res.result;
          this.buildView(this.user);
          this.loading = false;

          const today = new Date().toISOString().split('T')[0];
          this.loadAuditsForUser(today.replace(/-/g, '/'));

          // Load role details to get modules, GL accounts, and recon types
          const roleId = Array.isArray(this.user.roles) ? this.user.roles[0]?.id : this.user.roles?.id;
          if (roleId) {
            this.loadRoleDetails(roleId);
          }
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load user: ' + err.message);
          this.loading = false;
        }
      });
  }

  loadRoleDetails(roleId: number): void {
    this.roleService.getRoleById(roleId, false)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          const roleData = res?.role;
          // Extract policy IDs from the role's policyDetails (PolicyConfiGRequestDTO has id, policyName, etc.)
          const policies: any[] = roleData?.policyDetails || [];
          const policyIds: number[] = policies
            .map((p: any) => p?.id)
            .filter((id: any) => !!id);

          // Fetch module types scoped to this role's policies via the backend policyIds filter
          this.loadModuleTypesForPolicies(policyIds);
        },
        error: (err) => {
          console.error('Failed to load role details:', err);
        }
      });
  }

  loadModuleTypesForPolicies(policyIds: number[]): void {
    // Call getAllModuleTypes with policyIds so the backend's searchModulesByPolicies
    // query scopes results to only the modules linked to this role's policies.
    // If policyIds is empty (role has no policies), we still load all modules.
    this.subsidiaryService.getAllModuleTypes(0, 1000, 'id', 'asc', policyIds)
      .pipe(
        takeUntil(this.subject),
        catchError(err => {
          console.error('Failed to load module types:', err);
          return of([]);
        })
      )
      .subscribe((allModules: any[]) => {
        this.moduleTypes = allModules.map((m: any) => ({
          id: m.id,
          moduleName: m.moduleName,
          reconType: m.reconType,
          processType: m.processType,
          status: m.status,
          subsidiaryName: m.subsidiaryName
        }));

        // Group module types by reconType to build the Recon Types tab
        const reconTypeMap = new Map<string, any[]>();
        this.moduleTypes.forEach((module: any) => {
          const reconType = module.reconType || 'UNKNOWN';
          if (!reconTypeMap.has(reconType)) {
            reconTypeMap.set(reconType, []);
          }
          reconTypeMap.get(reconType)!.push(module);
        });

        this.reconTypes = Array.from(reconTypeMap.entries()).map(([reconType, modules]) => ({
          reconType,
          moduleCount: modules.length,
          modules: modules.map((m: any) => m.moduleName).join(', ')
        }));

        this.updateModuleTypesTab();
        this.updateReconTypesTab();

        // Now load GL accounts per module — mirrors the module-types-under-recon-types cascade
        this.loadGLAccountsForModules(this.moduleTypes.map(m => m.id));
      });
  }

  loadGLAccountsForModules(moduleIds: number[]): void {
    if (moduleIds.length === 0) {
      this.glAccounts = [];
      this.updateGLAccountsTab();
      return;
    }

    // Fire one request per module type (same pattern as module types under recon types)
    // and merge all results — uses the dedicated /gl-maintenance/module-type/{id} endpoint
    const requests = moduleIds.map(id =>
      this.subsidiaryService.getGLAccountsByModuleType(id).pipe(
        catchError(() => of([]))
      )
    );

    forkJoin(requests)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (results: any[]) => {
          this.glAccounts = results
            .flatMap((res: any) => {
              // Backend returns an array directly or wrapped in result/data
              const list = Array.isArray(res) ? res : (res?.result?.data || res?.data || []);
              return list;
            })
            .map((gl: any) => ({
              id: gl.id,
              glName: gl.glName || gl.glAccountName,
              glNumber: gl.glNumber,
              statementAccountNumber: gl.statementAccountNumber,
              moduleTypeName: gl.moduleTypeName,
              status: gl.status
            }));

          this.updateGLAccountsTab();
        },
        error: (err) => {
          console.error('Failed to load GL accounts:', err);
          this.glAccounts = [];
          this.updateGLAccountsTab();
        }
      });
  }

  updateModuleTypesTab(): void {
    const moduleTypesTab = this.tabs.find(tab => tab.label === 'Module Types');
    if (moduleTypesTab) {
      moduleTypesTab.data = this.moduleTypes;
      if (this.viewDetailsComponent?.activeTabIndex === this.tabs.indexOf(moduleTypesTab)) {
        this.viewDetailsComponent.applyFilter();
      }
    }
  }

  updateReconTypesTab(): void {
    const reconTypesTab = this.tabs.find(tab => tab.label === 'Recon Types');
    if (reconTypesTab) {
      reconTypesTab.data = this.reconTypes;
      if (this.viewDetailsComponent?.activeTabIndex === this.tabs.indexOf(reconTypesTab)) {
        this.viewDetailsComponent.applyFilter();
      }
    }
  }

  updateGLAccountsTab(): void {
    const glAccountsTab = this.tabs.find(tab => tab.label === 'GL Accounts');
    if (glAccountsTab) {
      glAccountsTab.data = this.glAccounts;
      if (this.viewDetailsComponent?.activeTabIndex === this.tabs.indexOf(glAccountsTab)) {
        this.viewDetailsComponent.applyFilter();
      }
    }
  }

  loadAllSubsidiaries(page: number,
    size: number,
    sortBy: string,
    direction: string): void {
    this.subsidiaryService.getAllSubsidiaries(page, size, sortBy, direction)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          const allSubs = res.result?.data || res;
          this.subsidiaries = allSubs.filter(sub => sub.status === true);

          const subsidiaryTab = this.tabs.find(tab => tab.label === 'Subsidiaries');
          if (subsidiaryTab) {
            subsidiaryTab.data = this.subsidiaries;
            if (this.viewDetailsComponent?.activeTabIndex === this.tabs.indexOf(subsidiaryTab)) {
              this.viewDetailsComponent.applyFilter();
            }
          }
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load subsidiaries: ' + err.message);
        }
      });
  }


  buildView(user: any): void {
    this.leftColumnFields = [
      { label: 'Email', value: user.email },
      { label: 'Role', value: user?.roles?.name },
    ];

    this.rightColumnFields = [
      {
        label: 'Logged In',
        value: user.isLoggedIn === 1 ? 'Yes' : 'No'
      },
      { label: 'Created On', value: new Date(user.creationDate).toLocaleDateString() },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_USER,
        onClick: () => this.editUser()
      }
    ];

    const rolesArray = Array.isArray(user.roles) ? user.roles : [user.roles];

    const formattedRoles = rolesArray.map((r: any) => ({
      name: r?.name,
      accessRights: (r?.accessRights || []).map((ar: any) => ar.name).join(', ')
    }));

    this.tabs = [
      {
        label: 'Audit Trail',
        icon: 'audit_icon.svg',
        data: [],
        columns: [
          { label: 'IP Address', field: 'ipAddress' },
          { label: 'Module', field: 'moduleType' },
          { label: 'Action', field: 'action' },
          { label: 'Timestamp', field: 'timestamp' },
          { label: 'Status', field: 'status', type: 'badge' },
          { label: 'Endpoint', field: 'endpoint' }
        ],
        actions: []
      },
      {
        label: 'Subsidiaries',
        icon: 'subsidiary.svg',
        data: this.subsidiaries || [],
        columns: [
          { label: 'Subsidiary Name', field: 'subsidiaryName' },
          { label: 'Code', field: 'subsidiaryCode' },
          { label: 'Status', field: 'status', type: 'badge' },
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_SUBSIDIARY,
            onClick: (row: any) => this.router.navigate(['/admin/configurations/view-subsidiary', row.id])
          }
        ]
      },
      {
        label: 'Module Types',
        icon: 'gl_icon.svg',
        data: this.moduleTypes || [],
        columns: [
          { label: 'Module Name', field: 'moduleName' },
          { label: 'Recon Type', field: 'reconType' },
          { label: 'Process Type', field: 'processType' },
          { label: 'Subsidiary', field: 'subsidiaryName' },
          { label: 'Status', field: 'status', type: 'badge' }
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_MODULE_TYPE,
            onClick: (row: any) => this.router.navigate(['/admin/configurations/module-types/view', row.id])
          }
        ]
      },
      {
        label: 'GL Accounts',
        icon: 'gl_icon.svg',
        data: this.glAccounts || [],
        columns: [
          { label: 'GL Account', field: 'glName' },
          { label: 'GL Number', field: 'glNumber' },
          { label: 'Statement Account Number', field: 'statementAccountNumber' },
          { label: 'Module Type', field: 'moduleTypeName' },
          { label: 'Status', field: 'status', type: 'badge' }
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_GL_MAINTENANCE,
            onClick: (row: any) => this.router.navigate(['/admin/configurations/gl-maintenance/view', row.id])
          }
        ]
      },
      {
        label: 'Recon Types',
        icon: 'matching_icon.svg',
        data: this.reconTypes || [],
        columns: [
          { label: 'Recon Type', field: 'reconType' },
          { label: 'Module Count', field: 'moduleCount' },
          { label: 'Modules', field: 'modules' }
        ],
        actions: []
      }
    ];
  }

  editUser(): void {
    if (!this.user) return;
    console.log("Editing user:", this.user);
    const navigationExtras: NavigationExtras = {
      queryParams: {
        id: this.user?.id,
      }
    }
    this.router.navigate(['/admin/user-accounts/add-account'], navigationExtras);

    // const dialogConfig = new MatDialogConfig();
    // dialogConfig.disableClose = false;
    // dialogConfig.autoFocus = true;
    // dialogConfig.width = "950px";
    // dialogConfig.data = {
    //   user: this.user,
    // };

    // const dialogRef = this.dialog.open(UpdateAccountComponent, dialogConfig);

    // dialogRef.afterClosed().subscribe(() => {
    //   this.loadUser(this.user.id);
    // });


  }

  back(): void {
    this.router.navigate(['/admin/user-accounts/all']);
  }

  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }
}

