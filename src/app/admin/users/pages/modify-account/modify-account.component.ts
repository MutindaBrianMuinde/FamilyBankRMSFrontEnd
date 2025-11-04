import { Component, Inject, OnInit } from "@angular/core";
import { UntypedFormBuilder, UntypedFormGroup, Validators } from "@angular/forms";
import { MatLegacyDialog as MatDialog, MatLegacyDialogRef as MatDialogRef, MAT_LEGACY_DIALOG_DATA as MAT_DIALOG_DATA } from "@angular/material/legacy-dialog";
import { Router } from "@angular/router";
import { takeUntil } from "rxjs";
import { UserService } from "src/app/data/services/user.service";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ActiveAccountsComponent } from "../active-accounts/active-accounts.component";
import { RolesLookupComponent } from "../dialogs/roles-lookup/roles-lookup.component";
import {UserError} from "../../../../shared/data/error";

@Component({
    selector: "app-modify-account",
    templateUrl: "./modify-account.component.html",
    styleUrls: ["./modify-account.component.sass"],
    standalone: false
})
export class ModifyAccountComponent extends BaseComponent implements OnInit {
  user: any;
  userId: any;
  loading: boolean;
  accountForm: UntypedFormGroup;

  constructor(
    private dialog: MatDialog,
    public dialogRef: MatDialogRef<ActiveAccountsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private fb: UntypedFormBuilder,
    private userService: UserService,
    private snackbar: SnackbarService,
    private router: Router
  ) {
    super();

    this.user = data.account;

    this.userId = this.user.id;
  }

  ngOnInit(): void {
    console.log("User Data", this.data);

    this.updateAccountForm();
    // this.getRoles();
  }

  updateAccountForm() {
    this.accountForm = this.fb.group({
      roleId: ["", [Validators.required]],
    });
  }

  updateAccount() {
    this.loading = true;
    const dt = {
      email: this.data.account.email,
      roleId: this.accountForm.value.roleId
    }
    this.userService
      .updateUserRole(dt)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {
          if (res.statusCode == 200 || res.statusCode == 201) {
            this.snackbar.showNotification( res.message, "snackbar-success");

            this.dialogRef.close();
          } else {
            this.loading = false;
            throw new UserError(res.message);
          }
        },
        (err) => {
          this.loading = false;
          throw new UserError(err.message);
        }
      );
  }

  roleLookup(){
    const dialogRef = this.dialog.open(RolesLookupComponent, {
      width: "500px",
      data: {
        action: "Meeting Categories Lookup",
      },
    });

    dialogRef.afterClosed().subscribe(
      (result) => {
        console.log("Result ", result);
        this.accountForm.patchValue({
          roleId: result.data.id,
        });
      },
      (err) => {
        throw new UserError(err.message);;
      }
    );
  }

  onNoClick() {
    this.dialogRef.close();
  }
}
