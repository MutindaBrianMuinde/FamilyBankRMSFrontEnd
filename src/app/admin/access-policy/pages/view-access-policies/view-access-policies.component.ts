import { SelectionModel } from "@angular/cdk/collections";
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnInit,
  TemplateRef,
  ViewChild,
} from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatMenuTrigger } from "@angular/material/menu";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { NavigationExtras, Router } from "@angular/router";
import { takeUntil, throwError } from "rxjs";
import { UserService } from "src/app/data/services/user.service";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { UnlockAccountComponent } from "src/app/admin/users/pages/unlock-account/unlock-account.component";
import { RestoreAccountComponent } from "src/app/admin/users/pages/restore-account/restore-account.component";
import { ModifyAccountComponent } from "src/app/admin/users/pages/modify-account/modify-account.component";
import { LockAccountComponent } from "src/app/admin/users/pages/lock-account/lock-account.component";
import { AdminUpdateUserPasswordComponent } from "src/app/admin/users/pages/dialogs/admin-update-user-password/admin-update-user-password.component";
import { DeleteAccountComponent } from "src/app/admin/users/pages/delete-account/delete-account.component";
import { AccountDetailsComponent } from "src/app/admin/users/pages/account-details/account-details.component";
import { UpdateAccountComponent } from "src/app/admin/users/pages/update-account/update-account.component";
import { User } from "../../../../core/models/user";
import { UserError } from "../../../../shared/data/error";
import { ResetPasswordComponent } from "src/app/admin/users/pages/reset-password/reset-password.component";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { UpdateRoleComponent } from "src/app/admin/roles/pages/update-role/update-role.component";
import { AccessPolicy } from "../../data/access-policy-service/access-policy";
import { PermissionsReference } from "src/app/data/types/permissions-reference";

@Component({
  selector: 'app-view-access-policies',
  standalone: false,
  templateUrl: './view-access-policies.component.html',
  styleUrl: './view-access-policies.component.sass',
})
export class ViewAccessPoliciesComponent extends BaseComponent implements OnInit {
  protected readonly PermissionsReference = PermissionsReference;
  users: User[] = [];
  dataSource!: MatTableDataSource<any>;
  selection = new SelectionModel<any>(true, []);
  index: number;
  id: number;
  isLoading = true;

  accessPolicies: any[] = [];
  filteredAccessPolicies: any[] = [];
    //Pagination & Sorting
  page: number = 0;
  size: number = 100;
  totalDataCount: number
  direction: string = 'asc';
  sortBy: string = 'id';

  inactivePolicies = 0;
  activePolicies = 0;
  deletedAccounts = 0;
  totalPolicies = 0;

  filteredUsers: User[] = [];
  selectedUserCard: 'TOTAL' | 'ACTIVE' | 'INACTIVE' = 'TOTAL';

  statusCards = [
    {
      key: 'TOTAL',
      title: 'Total Policies',
      count: () => this.totalPolicies,
      icon: 'accounts_icon.svg'
    },
    {
      key: 'ACTIVE',
      title: 'Active Policies',
      count: () => this.activePolicies,
      icon: 'active_icon.svg'
    },
    {
      key: 'INACTIVE',
      title: 'Inactive Policies',
      count: () => this.inactivePolicies,
      icon: 'locked_icon.svg'
    }
  ];
  constructor(
    private userService: UserService,
    public dialog: MatDialog,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private snackbar: SnackbarService,
    private accessPolicyService: AccessPolicy,
  ) {
    super();
  }

  @ViewChild(MatPaginator, { static: true }) paginator: MatPaginator;
  @ViewChild(MatSort, { static: true }) sort: MatSort;
  @ViewChild("filter", { static: true }) filter: ElementRef;
  @ViewChild(MatMenuTrigger)
  contextMenu: MatMenuTrigger;
  contextMenuPosition = { x: "0px", y: "0px" };

  columns = [
    { label: "#", field: "index" },
    { label: "Policy Name", field: "policyName", width: "20ch" },
    { label: "Description", field: "policyDescription", width: "20ch" },
    { label: "Status", field: "policyStatus", type: "badge" },
  ];

  actions = [
    //View Access Policy
    {
      label: "View",
      icon: "visibility",
      permission: this.PermissionsReference.VIEW_POLICY,
      onClick: (row: User) => this.detailsCall(row),
    },

    //Edit Access Policy
    {
      label: "Edit",
      icon: "edit",
      permission: this.PermissionsReference.EDIT_POLICY,
      onClick: (row: User) => this.editAccessPolicy(row)
    },

    {
      label: "Delete",
      icon: "delete",
      permission: this.PermissionsReference.DELETE_POLICY,
      onClick: (row: User) => this.deleteAccessPolicy(row),
    }
  ];


  ngOnInit(): void {
    this.searchAccessPolicies();
    this.getUserAnalytics();
  }

  onUserCardClick(cardKey: 'TOTAL' | 'ACTIVE' | 'INACTIVE') {
    this.selectedUserCard = cardKey;

    switch (cardKey) {
      case 'TOTAL':
        this.filteredUsers = [...this.users];
        break;
      case 'ACTIVE':
        this.filteredUsers = this.users.filter(
          u => this.getNormalizedStatus(u) === 'active'
        );
        break;
      case 'INACTIVE':
        this.filteredUsers = this.users.filter(
          u => this.getNormalizedStatus(u) === 'inactive'
        );
        break;
    }
  }

  private getNormalizedStatus(row: User): string {
    return (row?.status ?? "").trim().toLowerCase();
  }

  refresh() {
    this.searchAccessPolicies();
    this.getUserAnalytics();
  }


  getAllUsers() {
    this.userService.fetchAllUserAccounts()
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          this.users = res.users.map((user: any, index: number) => ({
            ...user,
            index: index + 1,
            roleName: this.mapRoles(user.roles)
          }));

          this.isLoading = false;
          this.filteredUsers = [...this.users];
        },
        error: (err) => {
          this.isLoading = false;
          throw err;
        },
      });
  }

  searchAccessPolicies(searchTerm?: string) {
    console.log("Searching access policies with term:", searchTerm);  
    this.isLoading = true;
    const params = {
      pageNumber: this.page,
      pageSize: this.size,
    }
    if(searchTerm) params['searchTerm'] = searchTerm;
    this.accessPolicyService.searchAccessPolicies(params).subscribe({
      next: (response: any) => {
        this.accessPolicies = response.result?.content || [];
        this.totalDataCount = response?.result?.totalElements
        this.remapAccessPolicies();
        console.log('Fetched access policies:', this.accessPolicies);
        this.isLoading = false;
      },
      error: (error: any) => {
        console.log('error loading access policies', error);
        this.isLoading = false;
      }
    });
  }

  remapAccessPolicies(){
    this.filteredAccessPolicies  = this.accessPolicies.map((policy: any) => {
      return {
        id: policy?.policyDetails?.id,
        policyName: policy?.policyDetails?.policyName,
        policyDescription: policy?.policyDetails?.policyDescription,
        policyStatus: policy?.policyDetails?.policyStatus,
        moduleIds: policy?.moduleIds
      }
    })
  }
  



  private mapRoles(roles: any[]): string {
    if (!roles || roles.length === 0) return "—";
    return roles.map(r => r.name.replace("ROLE_", "")).join(", ");
  }

  editAccessPolicy(policy: any) {
    console.log("editAccessPolicy", policy);
    const navigationExtras: NavigationExtras = {
      queryParams: {
        id: policy?.id
      }
    }
    this.router.navigate(['/admin/access-policies/manage-access-policy'], navigationExtras);
  }


  detailsCall(policy:any) {
    const navigationExtras: NavigationExtras = {
      queryParams: {
        id: policy?.id
      }
    }
    this.router.navigate([
      "/admin/access-policies/view-access-policy"
    ], navigationExtras);
  }



  getUserAnalytics() {
    this.userService.getUserAnalytics().subscribe({
      next: (res) => {
        this.activePolicies = 0;
        this.inactivePolicies = 0;
        this.deletedAccounts = 0;

        res.forEach((each) => {
          switch (each.status.toLowerCase()) {
            case "active":
              this.activePolicies = each.count;
              break;
            case "inactive":
              this.inactivePolicies = each.count;
              break;
            case "deleted":
              this.deletedAccounts = each.count;
              break;
          }
        });

        this.totalPolicies = this.activePolicies + this.inactivePolicies + this.deletedAccounts;
        this.cdr.detectChanges();
      },
      error: (err) => console.error(err)
    });
  }

  deleteCall(account) {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = "500px";
    dialogConfig.data = {
      account,
    };

    const dialogRef = this.dialog.open(DeleteAccountComponent, dialogConfig);

    dialogRef.afterClosed().subscribe((res) => {
      this.getAllUsers();
      this.getUserAnalytics();
    });
  }


  addNewAccessPolicy() {
    this.router.navigate(["/admin/access-policies/manage-access-policy"]);
  }

  //Delete Access Policy
  deleteAccessPolicy(policy: any){
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Delete Access Policy',
        message: `Are you sure you want to delete the Policy "${policy?.policyName}"? This action cannot be undone.`,
        confirmText: 'Delete',
        cancelText: 'Cancel',
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.accessPolicyService.deleteAccessPolicy({id: policy.id}).subscribe({
          next: () => {
            this.refresh();
          },
          error: (err) => {
            console.error('Delete failed:', err);
          }
        });
      }
    });
  }
}
