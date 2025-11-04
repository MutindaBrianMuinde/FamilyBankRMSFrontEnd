import { Component, Inject, OnInit } from '@angular/core';
import { MatLegacyDialogRef as MatDialogRef, MAT_LEGACY_DIALOG_DATA as MAT_DIALOG_DATA } from '@angular/material/legacy-dialog';
import { takeUntil } from 'rxjs';
import { UserService } from 'src/app/data/services/user.service';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { AccountService } from '../../data/services/account.service';
import { Account } from '../../data/types/account';
import { DeletedAccountsComponent } from '../deleted-accounts/deleted-accounts.component';
import {UserError} from "../../../../shared/data/error";

@Component({
    selector: 'app-restore-account',
    templateUrl: './restore-account.component.html',
    styleUrls: ['./restore-account.component.sass'],
    standalone: false
})
export class RestoreAccountComponent extends BaseComponent implements OnInit {
  account: Account;
  userId: number;
  loading: boolean;

  constructor(
    public dialogRef: MatDialogRef<DeletedAccountsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private snackbar: SnackbarService,
    private userService: UserService
  ) {
    super();
  }

  ngOnInit(): void {
    console.log("User ID ", this.data)

    this.account = this.data.account;

    this.userId = this.data.account.id;
  }

  confirmRestoreAccount() {
    this.loading = true
    this.userService.restoreDeletedUserAccount(this.data.account.email)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {
          if(res.statusCode == 200 || res.statusCode == 201){
            this.snackbar.showNotification( res.message, "snackbar-success");

             this.dialogRef.close();
          }else {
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

  onNoClick() {
    this.dialogRef.close();
  }

}
