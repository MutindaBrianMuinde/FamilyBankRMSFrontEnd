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
import { Observable, takeUntil, throwError } from "rxjs";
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
import { MakerCheckerComponent } from "src/app/shared/components/maker-checker/maker-checker.component";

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
  pageNumber: number = 0;
  pageSize: number = 10;
  totalDataCount: number = 0;
  direction: string = 'asc';
  sortBy: string = 'id';

  inactivePolicies = 0;
  activePolicies = 0;
  totalPolicies = 0;

  filteredUsers: User[] = [];
  selectedUserCard: 'TOTAL' | 'ACTIVE' | 'INACTIVE' = 'TOTAL';
  selectedPolicyStatus: string = '';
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

  approvalStatus: 'APPROVED' | 'PENDING_ONBOARDING_APPROVAL' | 'PENDING_UPDATE_APPROVAL' | null = null;
  userStatus: 'ACTIVE' | 'INACTIVE' | null = null;
    approvalStatusFilters: { label: string, value: any }[] = [
    { label: 'Approved', value: 'APPROVED' },
    { label: 'Pending Creation Approval', value: 'PENDING_ONBOARDING_APPROVAL' },
    { label: 'Pending Update Approval', value: 'PENDING_UPDATE_APPROVAL' },
    // { label: 'Pending Deletion Approval', value: 'PENDING_DELETE_APPROVAL' },

  ]

   isRowPending(approvalStatus: string): boolean {
    return approvalStatus?.toLowerCase().includes("pending");
  }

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
      onClick: (row: any) => this.editAccessPolicy(row),
      show: (row: any) => (row.approvalStatus !== 'PENDING_ONBOARDING_APPROVAL')
    },

    //Delete Access Policy
    {
      label: "Delete",
      icon: "delete",
      permission: this.PermissionsReference.DELETE_POLICY,
      onClick: (row: any) => this.deleteAccessPolicy(row),
    },
  ];

  approvalActions = [
    
    //Approve Access Policy
    {
      label: 'Approve',
      icon: 'check_circle',
      permission: this.PermissionsReference.APPROVE_POLICY,
      onClick: (row: any) => this.openMakerCheckerDialog(row, "APPROVE"),
      show: (row: any) => this.isRowPending(row?.approvalStatus)
    },

    //Reject Access Policy
    {
      label: 'Reject',
      icon: 'cancel',
      permission: this.PermissionsReference.APPROVE_POLICY,
      onClick: (row: any) => this.openMakerCheckerDialog(row, "REJECT"),
      show: (row: any) => this.isRowPending(row?.approvalStatus)
    },
  ]

  ngOnInit(): void {
    this.searchAccessPolicies();
    this.getPoliciesAnalytics();
  }

  onPolicyCardClick(cardKey: 'TOTAL' | 'ACTIVE' | 'INACTIVE') {
    this.selectedUserCard = cardKey;
    if(cardKey === 'TOTAL') {
      this.selectedPolicyStatus = null
    }else{
    this.selectedPolicyStatus = cardKey
    }
    this.searchAccessPolicies()
  }

  private getNormalizedStatus(row: User): string {
    return (row?.status ?? "").trim().toLowerCase();
  }

  refresh() {
    this.searchAccessPolicies();
    this.getPoliciesAnalytics();
  }


  fetchAccessPolicies() {
     if (this.approvalStatus === ('PENDING_UPDATE_APPROVAL')) {
      this.searchPendingPolicies();
    } else {
      this.searchAccessPolicies();
    }
  }

   //Fetch Users from the Draft Table
  //Only When 'PENDING' Filter is Selected
  searchPendingPolicies(searchTerm?: string) {
    this.isLoading = true;
    const params = {
      pageNumber: this.pageNumber,
      pageSize: this.pageSize,
      updateRecordsType: 'POLICY'
    }
    if (searchTerm) params['searchTerm'] = searchTerm;
    if (this.approvalStatus !== null) params['approvalStatus'] = this.approvalStatus;
    if(this.selectedPolicyStatus) params['policiesStatus'] = this.selectedPolicyStatus


    this.userService.searchDrafts(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          this.isLoading = false;
          this.totalDataCount = res?.result?.totalElements;
          this.accessPolicies = res.result?.content || [];
          this.remapAccessPolicies();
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
      pageNumber: this.pageNumber,
      pageSize: this.pageSize,
    }
    if(searchTerm) params['policyName'] = searchTerm;
    if(this.selectedPolicyStatus) params['policiesStatus'] = this.selectedPolicyStatus
    if(this.approvalStatus) params['approvalStatus'] = this.approvalStatus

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
        id: policy?.policyDetails?.id ?? policy?.policiesConfig?.id,
        policyName: policy?.policyDetails?.policyName  ?? policy?.policiesConfig?.policyName,
        policyDescription: policy?.policyDetails?.policyDescription ?? policy?.policiesConfig?.policyDescription,
        policyStatus: policy?.policyDetails?.policyStatus ?? policy?.policiesConfig?.policiesStatus,
        approvalStatus: policy?.policyDetails?.approvalStatus ?? policy?.policiesConfig?.approvalStatus,
        moduleIds: policy?.moduleIds ?? policy?.moduleTypesIds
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



  getPoliciesAnalytics() {
    this.accessPolicyService.getPoliciesAnalytics().subscribe({
      next: (response) => {
        this.activePolicies = response.result?.activePoliciesCount || 0;
        this.inactivePolicies = response.result?.inactivePoliciesCount || 0;
        this.totalPolicies = this.activePolicies + this.inactivePolicies || 0;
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
      this.searchAccessPolicies();
      this.getPoliciesAnalytics();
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

    openMakerCheckerDialog(row: any, actionType: "APPROVE" | "REJECT") {
      console.log("Opening Maker-Checker Dialog for action:", actionType, "on user:", row);
      const actionLabel = actionType === "APPROVE" ? "Approve Access Policy" : "Reject Access Policy";
  
      const dialogRef = this.dialog.open(MakerCheckerComponent, {
        disableClose: true,
        width: "1000px",
        maxWidth: "90vw",
        panelClass: "app-maker-checker-dialog",
        data: {
          title: actionLabel,
          subtitle: "Review details before confirming action",
          status: row.status,
          preSelectedAction: actionType,
          fields: [
            { label: "Policy ID", value: row.id },
            { label: "Policy Name", value: row.policyName },
            { label: "Policy Description", value: row.policyDescription },
            {label: 'Policy Status', value: row?.policyStatus},
          ],
  
          onConfirm: (decision: 'APPROVED' | 'REJECTED', reason?: string) => {
            let apiCall: Observable<any>;
            const params = {
              entityId: row?.id,
              approvalStatus: actionType === "APPROVE" ? 'APPROVED' : 'REJECTED',
              remarks: reason ?? '',
              updateRecordsType: 'POLICY'
            }
  
            if (decision === 'REJECTED' && !reason?.trim()) {
              this.snackbar.alertError('Rejection reason is required');
              return;
            }
            apiCall = this.userService.makerCheckerApproval(params,true);
  
            apiCall.subscribe({
              next: () => {
                this.searchAccessPolicies()
                dialogRef.close();
              },
              error: (err) => {
  
  
              }
            });
          }
        }
      });
    }

    pageChangeEvent(event: { pageNumber: number; pageSize: number }) {
    this.pageNumber = event.pageNumber;
    this.pageSize = event.pageSize;
    this.searchAccessPolicies();
  }


  filterByStatus(filterBy: 'APPROVED' | 'PENDING_ONBOARDING_APPROVAL' | 'PENDING_UPDATE_APPROVAL' | null) {
    console.log("Filtering by approval status:", filterBy);
    this.approvalStatus = filterBy;
    console.log("Current filters - Approval Status:", this.approvalStatus, "User Status:", this.userStatus);
    this.fetchAccessPolicies()
  }

    getActionButtons(): any[] {
    if(this.approvalStatus && this.approvalStatus.toLowerCase().includes("pending")) {
      return [...this.approvalActions]
    }else {
      return [...this.actions]
    }
  }
}
