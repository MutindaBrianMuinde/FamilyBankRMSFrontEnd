import { Component, ElementRef, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { ActivatedRoute, NavigationExtras, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { UserService } from 'src/app/data/services/user.service';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { UpdateAccountComponent } from '../update-account/update-account.component';
import { MatDialog, MatDialogConfig } from '@angular/material/dialog';
import { AuditService } from 'src/app/admin/dashboard/auditing/services/audit.service';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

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
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load user: ' + err.message);
          this.loading = false;
        }
      });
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

