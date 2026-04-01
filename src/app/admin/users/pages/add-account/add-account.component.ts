import { Component, OnInit } from "@angular/core";
import { UntypedFormBuilder, UntypedFormGroup, Validators } from "@angular/forms";
import { MatDialog } from "@angular/material/dialog";
import { ActivatedRoute, Route, Router } from "@angular/router";
import { takeUntil } from "rxjs";
import { UserService } from "src/app/data/services/user.service";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { Role } from "../../data/types/role";
import { RolesLookupComponent } from "../dialogs/roles-lookup/roles-lookup.component";
import {UserError} from "../../../../shared/data/error";

@Component({
    selector: "app-add-account",
    templateUrl: "./add-account.component.html",
    styleUrls: ["./add-account.component.sass"],
    standalone: false
})
export class AddAccountComponent extends BaseComponent implements OnInit {
  userForm: UntypedFormGroup;
  userDetails: any;
  roles: Role[] = [];
  loading = false;

  constructor(
    private dialog: MatDialog,
    private fb: UntypedFormBuilder,
    private router: Router,
    private userService: UserService,
    private snackbar: SnackbarService,
    private route: ActivatedRoute,
  ) {
    super();
  }
  editMode: boolean = false;
  ngOnInit(): void {
    this.userForm = this.fb.group({
      id: [""],
      email: ["", [Validators.required]],
      firstName: ["", [Validators.required]],
      lastName: ["", [Validators.required]],
      // phoneNumber: [""],
      // role: ["", [Validators.required]],
      roleId: ["", [Validators.required]],
      roleName: ["", [Validators.required]],
    });

    //get queryparams
    this.route.queryParams.subscribe(params => {

      //Edit Mode
      if (params.id) {
        this.editMode = true;
         this.getUserById(params.id);
      }
    })
  }


  getUserById(id: string) {
    this.loading = true;
    console.log("Fetching user details for ID: ", id);
    this.userService.getUserById(+id).pipe(takeUntil(this.subject)).subscribe(
      (res) => {
        this.loading = false;
        this.userDetails = res?.result;
        console.log("User details fetched: ", this.userDetails);
        this.userForm.patchValue({
          id: this.userDetails?.id,
          email: this.userDetails?.email,
          firstName: this.userDetails?.firstName,
          lastName: this.userDetails?.lastName,
          roleId: this.userDetails?.roles?.id,
          roleName: this.userDetails?.roles?.name,
        });
        console.log("User form patched with details: ", this.userForm.value);
        console.log("User Form Validity", this.userForm.valid);
      },

      (err) => {
          this.loading = false;
          throw new UserError(err.message);
        }
    );
  }

  onCancel() {
    this.router.navigate([`/admin/user-accounts/all`]);
  }

  roleLookup() {
    const dialogRef = this.dialog.open(RolesLookupComponent, {
      width: "800px",
      data: {
        action: "Meeting Categories Lookup",
      },
    });

    dialogRef.afterClosed().subscribe(
      (result) => {
        console.log("Result ", result);
        this.userForm.patchValue({
          roleId: result.data.id,
          roleName: result.data.name,
        });
      },
      (err) => {
        throw new UserError(err.message);;
      }
    );
  }

  submit(){
    if(this.editMode){
      this.updateUser();
    }else{
      this.addUser();
    }
  }
  addUser() {
    this.loading = true;

    const payload = {
    ...this.userForm.value,
    role: this.userForm.value.roleId, // API expects ID
  };

    this.userService
      .createUserAccounts(payload)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {
          this.loading = false;

          if (res.statusCode == 200 || res.statusCode == 201) {
            this.snackbar.showNotification(res.message, "snackbar-success");
            this.router.navigate([`/admin/user-accounts/all`]);
          } else {
            this.loading = false;
            throw new UserError(res.message);
          }
        },
        (err) => {
          throw new UserError(err.message);;
          this.loading = false;
        }
      );
  }

  updateUser(){
    this.loading = true;

    const payload = {
      ...this.userForm.value,
      role: this.userForm.value.roleId, // API expects ID
    };

    this.userService
      .updateUser(payload?.id,payload)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {
          this.loading = false;

          if (res.statusCode == 200 || res.statusCode == 201) {
            this.snackbar.showNotification(res.message, "snackbar-success");
            this.router.navigate([`/admin/user-accounts/all`]);
          } else {
            this.loading = false;
            throw new UserError(res.message);
          }
        },
        (err) => {
          throw new UserError(err.message);
          this.loading = false;
        }
      );
  }
}
