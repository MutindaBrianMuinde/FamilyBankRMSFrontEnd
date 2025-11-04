import { SelectionModel } from '@angular/cdk/collections';
import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { MatLegacyDialog as MatDialog, MatLegacyDialogConfig as MatDialogConfig } from '@angular/material/legacy-dialog';
import { MatLegacyMenuTrigger as MatMenuTrigger } from '@angular/material/legacy-menu';
import { MatLegacyPaginator as MatPaginator } from '@angular/material/legacy-paginator';
import { MatSort } from '@angular/material/sort';
import { MatLegacyTableDataSource as MatTableDataSource } from '@angular/material/legacy-table';
import { User } from 'angular-feather/icons';
import { takeUntil } from 'rxjs';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { AccountService } from '../../data/services/account.service';
import { Account } from '../../data/types/account';
import { AccountDetailsComponent } from '../account-details/account-details.component';
import { ActivateAccountComponent } from '../activate-account/activate-account.component';

@Component({
    selector: 'app-inactive-accounts',
    templateUrl: './inactive-accounts.component.html',
    styleUrls: ['./inactive-accounts.component.sass'],
    standalone: false
})
export class InactiveAccountsComponent extends BaseComponent implements OnInit {
  displayedColumns: string[] = [
    "id",
    "username",
    "firstname",
    "lastname",
    "email",
    "status",
    "phonenumber",
    "viewDetails",
    "actions"
  ];
  inActiveAccounts: Account[] = [];
  dataSource!: MatTableDataSource<Account>;
  selection = new SelectionModel<Account>(true, []);
  index: number;
  id: number;
  isLoading = true;

  constructor(public accountService: AccountService, public dialog: MatDialog) {
    super();
   }

  @ViewChild(MatPaginator, { static: true }) paginator: MatPaginator;
  @ViewChild(MatSort, { static: true }) sort: MatSort;
  @ViewChild("filter", { static: true }) filter: ElementRef;
  @ViewChild(MatMenuTrigger)
  contextMenu: MatMenuTrigger;
  contextMenuPosition = { x: "0px", y: "0px" };

  ngOnInit(): void {
    this.getInActiveAccounts()
  }

  refresh(){
    this.getInActiveAccounts()
  }

  getInActiveAccounts() {
    // this.accountService
    //   .getInactiveAccounts()
    //   .pipe(takeUntil(this.subject))
    //   .subscribe(
    //     (res) => {
    //       this.inActiveAccounts = res;
    //       console.log(this.inActiveAccounts);

    //       if(this.inActiveAccounts.length > 0){
    //         this.isLoading = false;

    //         this.dataSource = new MatTableDataSource<Account>(this.inActiveAccounts);
    //         this.dataSource.paginator = this.paginator;
    //         this.dataSource.sort = this.sort;
    //       }
    //     },
    //     (err) => {
    //       throw new UserError(err.message);;
    //     }
    //   );
  }

  activateUserCall(user){
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = "500px";
    dialogConfig.data = {
      user
    }
    this.dialog.open(ActivateAccountComponent, dialogConfig)

    //console.log(user)
  }

  detailsCall(account){
    this.dialog.open(AccountDetailsComponent, {
      data: {
        account: account,
        action: 'details',
      },
      //height: "70%",
      width: "500px",
    })
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  // context menu
  onContextMenu(event: MouseEvent, item: Account) {
    event.preventDefault();
    this.contextMenuPosition.x = event.clientX + "px";
    this.contextMenuPosition.y = event.clientY + "px";
    this.contextMenu.menuData = { item: item };
    this.contextMenu.menu.focusFirstItem("mouse");
    this.contextMenu.openMenu();
  }

}
