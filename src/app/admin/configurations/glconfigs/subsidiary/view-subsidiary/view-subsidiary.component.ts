import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { UserService } from 'src/app/data/services/user.service';
import { User } from 'src/app/core/models/user';
import { Subject, takeUntil } from 'rxjs';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { AddSubsidiaryComponent } from '../add-subsidiary/add-subsidiary.component';
import { MatDialog } from '@angular/material/dialog';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-view-subsidiary',
  standalone: false,
  templateUrl: './view-subsidiary.component.html',
  styleUrl: './view-subsidiary.component.sass'
})
export class ViewSubsidiaryComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  private subject = new Subject<void>();
  subsidiary!: any;
  loading = true;

  users: User[] = [];
  isLoading = true;
  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator, { static: true }) paginator: MatPaginator;
  @ViewChild(MatSort, { static: true }) sort: MatSort;
  @ViewChild("filter", { static: true }) filter: ElementRef;

  moduleTypes: any[] = [];
  page = 0;
  size = 1000;
  sortBy = "id";
  direction = "desc";

  headerTitle = 'Subsidiary Details';
  headerSubtitle = 'View subsidiary configuration';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private subsidiaryService: ConfigshandlerService,
    private userService: UserService,
    private snackbar: NotificationToastService,
    private dialog: MatDialog 
  ) { }
  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');

    if (idParam) {
      const id = Number(idParam);
      this.loadSubsidiary(id);
      this.userService.fetchAllUserAccounts()
        .pipe(takeUntil(this.subject))
        .subscribe({
          next: (res) => {
            const users = res.users ?? [];
            if (this.subsidiary) {
              this.getAllUsers();
              this.buildView(this.subsidiary, users);
            }
          },
          error: (err) => console.error(err)
        });
    }
  }

  loadSubsidiary(id: number): void {
    this.loading = true;
    this.subsidiaryService.getSubsidiaryById(id).subscribe({
      next: (res) => {
        this.subsidiary = res;
        this.buildView(res);
        this.getModules();
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  getAllUsers() {
    this.userService
      .fetchAllUserAccounts()
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          this.users = res.users.content;

          console.log("Users ", this.users);

          if (this.users.length > 0) {
            this.isLoading = false;

            this.dataSource = new MatTableDataSource<any>(this.users);
            this.dataSource.paginator = this.paginator;
            this.dataSource.sort = this.sort;
          }
        },
        error: (err) => {
          this.isLoading = false;
          throw err;
        },
      });
  }

  getModules(): void {
    if (!this.subsidiary?.id) return;

    this.isLoading = true;

    this.subsidiaryService
      .getAllModuleTypes(this.page, this.size, this.sortBy, this.direction)
      .subscribe({
        next: (res) => {
          const allModules = res || [];

          // ✅ Filter modules by matching subsidiaryId
          this.moduleTypes = allModules.filter(
            (module: any) => Number(module.subsidiaryId) === Number(this.subsidiary.id)
          );

          const moduleTab = this.tabs.find(tab => tab.label === 'Modules');

          if (moduleTab) {
            moduleTab.data = this.moduleTypes;
            console.log('filtered modules', this.moduleTypes)

            if (this.viewDetailsComponent?.activeTabIndex === this.tabs.indexOf(moduleTab)) {
              this.viewDetailsComponent.applyFilter();
            }
          }

          this.isLoading = false;
        },
        error: (err) => {
          this.snackbar.alertError("Failed to load Module Types: " + err.message);
          this.isLoading = false;
        },
      });
  }

  formatReconDateTime(dateTimeString: string): string {
    if (!dateTimeString) return '-';
    
    try {
      // Handle format like "2026-03-19 10:33:49"
      const date = new Date(dateTimeString);
      if (!isNaN(date.getTime())) {
        const year = date.getFullYear();
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const day = date.getDate().toString().padStart(2, '0');
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        return `${year}-${month}-${day}`;
      }
      
      // Fallback to string parsing
      const parts = dateTimeString.split(' ');
      if (parts.length === 2) {
        const datePart = parts[0];
        const timePart = parts[1].substring(0, 5);
        return `${datePart}, ${timePart}`;
      }
      return dateTimeString;
    } catch (e) {
      return dateTimeString;
    }
  }

  buildView(data: any, users: any[] = []): void {
    this.leftColumnFields = [
      { label: 'Subsidiary Name', value: data.subsidiaryName },
      { label: 'Subsidiary Code', value: data.subsidiaryCode },
    ];

    this.rightColumnFields = [
      { label: 'Subsidiary shortname', value: data.shortName },
      { label: 'Created On', value: this.formatReconDateTime(data.createdAt) },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_SUBSIDIARY,
        onClick: () => this.editSubsidiary()
      }
    ];

    const formattedUsers = users.map(u => ({
      ...u,
      roles: u.roles.map((r: any) => r.name).join(', ')
    }));

    this.tabs = [
      {
        label: 'Modules',
        icon: 'modules_icon.svg',
        data: this.moduleTypes ?? [],
        columns: [
          { label: 'Module Name', field: 'moduleName' },
          { label: 'Process Type', field: 'processType' },
          { label: 'recon type', field: 'reconType' },
          { label: 'Status', field: 'status', type: 'badge' },
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_MODULE_TYPE,
            onClick: (row: any) => this.router.navigate(["/admin/configurations/module-types/view", row.id]),
          }
        ]
      },
      {
        label: 'Users',
        icon: 'accounts_icon.svg',
        data: formattedUsers || [],
        columns: [
          { label: 'First Name', field: 'firstName' },
          { label: 'Last Name', field: 'lastName' },
          { label: 'Email', field: 'email' },
          { label: 'Role', field: 'roles' },
          { label: 'Status', field: 'status', type: 'badge' }
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_USER,
            onClick: (row: any) => this.viewUser(row)
          }
        ]
      },
    ];
  }

  back(): void {
    this.router.navigate(['/admin/configurations/subsidiary']);
  }

  editSubsidiary(): void {
    if (!this.subsidiary) return;

    const dialogRef = this.dialog.open(AddSubsidiaryComponent, {
      width: "860px",
      maxWidth: "95vw",
      minHeight: "50vh",
      panelClass: ["clean-dialog", "top-aligned-dialog"],
      autoFocus: false,
      disableClose: false,
      data: { mode: 'update', row: this.subsidiary },
    });

    dialogRef.afterClosed().subscribe(() => {
      this.loadSubsidiary(this.subsidiary.id);
    });
  }

  viewUser(user: any): void {
    this.router.navigate(['/admin/user-accounts/view-account', user.id]);
  }

  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }
}
