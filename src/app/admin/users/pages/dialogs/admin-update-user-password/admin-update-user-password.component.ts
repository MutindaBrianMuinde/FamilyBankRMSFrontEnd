import { Component, Inject, OnInit } from '@angular/core';
import { UntypedFormGroup, UntypedFormBuilder, Validators } from '@angular/forms';
import { MatLegacyDialogRef as MatDialogRef, MAT_LEGACY_DIALOG_DATA as MAT_DIALOG_DATA } from '@angular/material/legacy-dialog';
import { Router } from '@angular/router';
import { takeUntil } from 'rxjs';
import { UserService } from 'src/app/data/services/user.service';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ActiveAccountsComponent } from '../../active-accounts/active-accounts.component';
import {UserError} from "../../../../../shared/data/error";

@Component({
    selector: 'app-admin-update-user-password',
    templateUrl: './admin-update-user-password.component.html',
    styleUrls: ['./admin-update-user-password.component.sass'],
    standalone: false
})
export class AdminUpdateUserPasswordComponent extends BaseComponent implements OnInit {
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
    private snackbar: SnackbarService,
    private router: Router
  ) {
    super();

    this.user = data.user;

    this.userId = this.user.id;
  }

  ngOnInit(): void {
    this.updateAccountForm();
    // this.getRoles();
    
  }

  

  updateAccountForm() {
    this.accountForm = this.fb.group({
      username: [this.user.username, [Validators.required]],
      password: ["", [Validators.required, Validators.minLength(4)]],
    });
  }

  updateAccount() {
    this.loading = true;

    this.userService
      .updateUserPassword(this.accountForm.value)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {
          // this.updateDepartment();

          if(res.statusCode == 200 || res.statusCode == 201){
            this.snackbar.showNotification(res.message, "snackbar-success");

             this.dialogRef.close();
          }else {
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
