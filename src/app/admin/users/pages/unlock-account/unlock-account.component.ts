import { Component, Inject, OnInit } from "@angular/core";
import { MatDialogRef, MAT_DIALOG_DATA } from "@angular/material/dialog";
import { takeUntil } from "rxjs";
import { UserService } from "src/app/data/services/user.service";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { AccountService } from "../../data/services/account.service";
import { Account } from "../../data/types/account";
import { ActiveAccountsComponent } from "../active-accounts/active-accounts.component";
import { LockedAccountsComponent } from "../locked-accounts/locked-accounts.component";
import { UserError } from "../../../../shared/data/error";

@Component({
  selector: "app-unlock-account",
  templateUrl: "./unlock-account.component.html",
  styleUrls: ["./unlock-account.component.sass"],
  standalone: false
})
export class UnlockAccountComponent extends BaseComponent implements OnInit {
  account: Account;
  userId: number;
  loading: boolean;

  constructor(
    public dialogRef: MatDialogRef<LockedAccountsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private snackbar: NotificationToastService,
    // private accountService: AccountService
    private userService: UserService
  ) {
    super();
  }

  ngOnInit(): void {
    this.account = this.data.account;

    this.userId = this.data.account.id;
  }

  unlockAccount() {
    this.loading = true
    this.userService
      .unlockUserAccount(this.data.account.email)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {

          if (res.statusCode == 200 || res.statusCode == 201) {
            this.snackbar.alertSuccess(res.message);

            this.dialogRef.close({ success: true, account: this.account });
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

  onNoClick(): void {
    this.dialogRef.close();
  }
}
