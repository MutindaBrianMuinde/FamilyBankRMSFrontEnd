import { HttpErrorResponse } from "@angular/common/http";
import { Component, Inject, OnInit } from "@angular/core";
import { UntypedFormGroup, UntypedFormBuilder, Validators } from "@angular/forms";
import { MatDialogRef, MAT_DIALOG_DATA } from "@angular/material/dialog";
import { Router } from "@angular/router";
import { takeUntil } from "rxjs";
import { UserService } from "src/app/data/services/user.service";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ActiveAccountsComponent } from "../active-accounts/active-accounts.component";
import { UserError } from "../../../../shared/data/error";

@Component({
  selector: "app-update-account",
  templateUrl: "./update-account.component.html",
  styleUrls: ["./update-account.component.sass"],
  standalone: false
})
export class UpdateAccountComponent extends BaseComponent implements OnInit {
  user: any
  userId: any;
  loading: boolean;
  accountForm: UntypedFormGroup;

  constructor(
    public dialogRef: MatDialogRef<ActiveAccountsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private fb: UntypedFormBuilder,
    // private accountService: AccountService,
    private userService: UserService,
    private snackbar: NotificationToastService,
    private router: Router
  ) {
    super();

    this.user = data.user;

    this.userId = this.user.id;
  }

  ngOnInit(): void {
    console.log("User Data", this.data)
    this.updateAccountForm();
    // this.getRoles();

  }



  updateAccountForm() {
    this.accountForm = this.fb.group({
      firstName: [this.user.firstName, [Validators.required]],
      lastName: [this.user.lastName, [Validators.required]],
      email: [this.user.email, [Validators.required, Validators.email]],
      role: [{ value: this.user.roles?.name || '', disabled: true }],
     status: [{ value: this.user.status, disabled: true }],
    });
  }

  updateAccount() {
    this.loading = true;

    this.userService
      .updateUser(this.userId, this.accountForm.value)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {
          // this.updateDepartment();

          if (res.statusCode == 200 || res.statusCode == 201) {
            this.snackbar.alertSuccess(res.message);

            this.dialogRef.close();
          } else {
            this.loading = false;
            throw new UserError(res.message);
          }
        },
        (err) => {
          this.loading = false;
          throw new UserError(err.message);;
        }
      );
  }


  onNoClick() {
    this.dialogRef.close();
  }
}
