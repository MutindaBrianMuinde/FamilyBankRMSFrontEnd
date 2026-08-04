import { Component, OnInit } from "@angular/core";
import { FormBuilder, FormGroup, UntypedFormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { takeUntil } from "rxjs";
import { TokenStorageService } from "src/app/core/service/token-storage.service";
import { NotificationToastService as NotificationService } from "src/app/data/services/notification-toast.service";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { RoleService } from "../../data/services/role.service";
import { Role } from "../../data/types/role";
import { Privilege } from "../../data/types/privilege";
import { NestedTreeControl } from "@angular/cdk/tree";
import { MatTreeNestedDataSource } from "@angular/material/tree";
import { SelectionModel } from "@angular/cdk/collections";
import { UserError } from "../../../../shared/data/error";
import { AccessPolicy } from "src/app/admin/access-policy/data/access-policy-service/access-policy";
import { MatDialog } from "@angular/material/dialog";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";

interface Node {
  name: string;
  children?: Node[];
  accessRight?: Privilege;
  category?: string;
  subCategory?: string;
}

interface SingleSelection {
  selected: SelectionModel<string>;
  total: number;
}

@Component({
  selector: "app-add-role",
  templateUrl: "./add-role.component.html",
  styleUrls: ["./add-role.component.scss"],
  standalone: false
})
export class AddRoleComponent extends BaseComponent implements OnInit {
  loading = false;
  function_type: string;

  roleForm!: FormGroup;
  rolesData: any;
  selectedPolicies: string[] = [];
    accessPoliciesTableColumns: any[] = [
    { label: 'Select', field: 'select', type: 'checkbox' },
    { label: 'Policy Name', field: 'policyName' },
    { label: 'Policy Description', field: 'policyDescription' },
    // { label: 'Modules', field: 'modules' },
  ]
  
  isLoading: boolean = false;
  accessPolicies: any[] = [];
  filteredAccessPolicies: any[]=[]
    //Pagination & Sorting
  page: number = 0;
  size: number = 10;
  totalItems: number = 0;
  direction: string = 'asc';
  sortBy: string = 'id';

constructor(
  private route: ActivatedRoute,
  private router: Router,
  private dialog: MatDialog,
  private notificationAPI: NotificationService,
  private accessPolicyService: AccessPolicy,
  private roleService: RoleService,
  private formBuilder: FormBuilder,
) {
  super();
  this.roleForm = this.formBuilder.group({
    id: [''],
    roleName: ['',[Validators.required]],
    roleDescription: ['', [Validators.required]],
    policyIds: [[], [Validators.required]],
    allPolicies: [false, [Validators.required]],
  });
}

ngOnInit() {
  this.searchAccessPolicies()
  const id = this.route.snapshot.paramMap.get('id');

  if (id) {
    this.function_type = 'UPDATE';
    this.loadRole(id);
  } else {
    this.function_type = 'ADD';
  }
}

  searchAccessPolicies(searchTerm?: string) {
    console.log("Searching access policies with term:", searchTerm);  
    this.isLoading = true;
    const params = {
      pageNumber: this.page,
      pageSize: this.size,
      policiesStatus: 'ACTIVE'
    }
    if(searchTerm) params['policyName'] = searchTerm;
    this.accessPolicyService.searchAccessPolicies(params).subscribe({
      next: (response: any) => {
        this.accessPolicies = response.result?.content || [];
        this.totalItems = response.result?.totalElements || 0;
        this.remapAccessPolicies();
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
    console.log("this.filteredAccessPolicies", this.filteredAccessPolicies);
  }
  
  onPageChange(event: { pageNumber: number; pageSize: number }): void {
    this.page = event.pageNumber;
    this.size = event.pageSize;
    this.searchAccessPolicies();
  }

  handleAccessPolicySelection(selectedPolicies: Set<string>) {
    if (selectedPolicies) {
      this.selectedPolicies = Array.from(selectedPolicies)
      this.roleForm.get('policyIds')?.setValue(this.selectedPolicies);
      this.roleForm.get('allPolicies')?.setValue(false);
    }
  }

  loadRole(id: string) {
    this.roleService.getRoleById(id, true).subscribe({
      next: (response: any) => {
        this.rolesData = response?.role
        this.selectedPolicies = (this.rolesData?.policyDetails || []).map((policy: any) => policy.id).map(String)
        this.roleForm.get('roleName')?.setValue(this.rolesData?.name);
        this.roleForm.get('roleDescription')?.setValue(this.rolesData?.description);
        this.roleForm.get('policyIds')?.setValue(this.selectedPolicies);
      },
      error: (err) => {
        this.notificationAPI.alertError(err.error?.message || 'Failed to load role');
        this.router.navigate(['/admin/roles/view']);
      }
    });
  }


  onSubmit() {``
    this.loading = true;
    const role = {
      roleName: this.roleForm.value.roleName.toUpperCase(),
      roleDescription: this.roleForm.value.roleDescription,
      policyIds: (this.selectedPolicies || []).map(Number),
    };

    if (!!this.rolesData) {
      role['id'] = this.rolesData.id;
    }

    if (this.function_type === "ADD") {
      this.roleService.createRole(role, true).subscribe({
        next: (res) => {
          this.loading = false;
          this.router.navigate(["/admin/roles/view"]);
        },
        error: (err) => {
          this.loading = false;
        }
      });
    } else if (this.function_type === "UPDATE") {
      this.roleService.updateRole(role, true).subscribe({
        next: (res) => {
          this.loading = false;
          this.notificationAPI.alertSuccess(res.message);
          this.router.navigate(["/admin/roles/view"]);
          // this.clearAll();
        },
        error: (err) => {
          this.loading = false;
        }
      });
    } else if (this.function_type === "DELETE") {
      this.roleService.deactivateRole(this.rolesData.id, true).subscribe({
        next: (res) => {
          this.loading = false;
          this.router.navigate(["/admin/roles/view"]);
          // this.clearAll();
        },
        error: (err) => {
          this.loading = false;
        }
      });
    }
  }

  onCancel(): void {
    if (this.roleForm.dirty) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        disableClose: true,
        width: "520px",
        maxWidth: "90vw",
        panelClass: "app-confirm-dialog",
        data: {
          title: "Unsaved Changes",
          message: "You have unsaved changes. If you leave now, your changes will be lost.",
          confirmText: "Leave",
          cancelText: "Stay",
        },
      });

      dialogRef.afterClosed().subscribe((confirmed) => {
        if (confirmed) {
          this.router.navigate(["/admin/roles/view"]);
        }
      });
    } else {
      this.router.navigate(["/admin/roles/view"]);
    }
  }
}
