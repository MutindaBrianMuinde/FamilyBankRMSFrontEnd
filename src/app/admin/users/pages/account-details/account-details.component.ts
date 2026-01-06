import { Component, Inject, OnInit } from '@angular/core';
import {  MatDialogRef,  MAT_DIALOG_DATA } from '@angular/material/dialog';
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
    public dialogRef: MatDialogRef<any>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private accountService: AccountService,
    private snackbar: SnackbarService
  ) {
    super();
  }

  ngOnInit(): void {
    console.log("Dialog data received:", this.data);
  console.log("Account inside dialog:", this.data?.account);
    this.account = this.data.account; 
  }
}
