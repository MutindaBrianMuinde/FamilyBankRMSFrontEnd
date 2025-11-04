import { Component, Inject, OnInit } from '@angular/core';
import { MatLegacyDialogRef as MatDialogRef, MAT_LEGACY_DIALOG_DATA as MAT_DIALOG_DATA } from '@angular/material/legacy-dialog';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { AccountService } from '../../data/services/account.service';
import { ActiveAccountsComponent } from '../active-accounts/active-accounts.component';
import {Account} from "../../data/types/account";

@Component({
    selector: 'app-account-details',
    templateUrl: './account-details.component.html',
    styleUrls: ['./account-details.component.sass'],
    standalone: false
})
export class AccountDetailsComponent extends BaseComponent implements OnInit {

  account: Account;
  userId: number;
  accessRights: [] = [];

  constructor(
    public dialogRef: MatDialogRef<ActiveAccountsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private accountService: AccountService,
    private snackbar: SnackbarService
  ) {
    super();
  }

  ngOnInit(): void {
    this.account = this.data.account;
    console.log(this.account);
  }
}
