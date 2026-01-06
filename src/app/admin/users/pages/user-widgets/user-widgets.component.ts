import {Component, Input, OnInit} from "@angular/core";
import {Router} from "@angular/router";
import {takeUntil} from "rxjs";
import {UserService} from "src/app/data/services/user.service";
import {BaseComponent} from "src/app/shared/components/base/base.component";
import {AccountService} from "../../data/services/account.service";
import {Account} from "../../data/types/account";
import {UserError} from "../../../../shared/data/error";

@Component({
    selector: "app-user-widgets",
    templateUrl: "./user-widgets.component.html",
    styleUrls: ["./user-widgets.component.sass"],
    standalone: false
})
export class UserWidgetsComponent extends BaseComponent implements OnInit {
    @Input() activeAccounts;
    @Input() totalAccounts;
    @Input() deletedAccounts;
    @Input() lockedAccounts;
    activeAccountsArray: Account[] = [];
    inactiveAccountsArray: Account[] = [];
    deletedAccountsArray: Account[] = [];
    lockedAccountsArray: Account[] = [];

    constructor(
        // private accountService: AccountService,
        private userService: UserService,
        private router: Router
    ) {
        super();
    }

    ngOnInit(): void {
    }

    getActiveUserAccounts() {
        this.userService.fetchAllActiveAccounts()
            .pipe(takeUntil(this.subject))
            .subscribe(
                (res) => {
                    this.activeAccountsArray = res.userData;

                    this.activeAccounts = this.activeAccountsArray.length;

                    this.getLockedAccounts();
                },
                (err) => {
                    throw new UserError(err.message);
                    ;
                }
            );
    }

    getTotalAccounts() {
        this.totalAccounts = this.activeAccounts + this.deletedAccounts + this.lockedAccounts;
    }

    getDeletedAccounts() {
        this.userService
            .fetchAllDeletedUserAccounts()
            .pipe(takeUntil(this.subject))
            .subscribe(
                (res) => {
                    this.deletedAccountsArray = res.userData;

                    this.deletedAccounts = this.deletedAccountsArray.length;

                    this.getTotalAccounts();
                },
                (err) => {
                    throw new UserError(err.message);
                    ;
                }
            );
    }

    getLockedAccounts() {
        this.userService
            .fetchAllLockedUserAccounts()
            .pipe(takeUntil(this.subject))
            .subscribe(
                (res) => {
                    this.lockedAccountsArray = res.userData;

                    this.lockedAccounts = this.lockedAccountsArray.length;

                    this.getDeletedAccounts();
                },
                (err) => {
                    throw new UserError(err.message);
                    ;
                }
            );
    }

    viewActivateUserAccounts() {
        this.router.navigate(["/admin/user-accounts/active-accounts"]);
    }

    viewInactiveUserAccounts() {
        this.router.navigate(["/admin/user-accounts/all"]);
    }

    viewdeletedAccounts() {
        this.router.navigate(["/admin/user-accounts/deleted-accounts"]);
    }

    viewLockedAccounts() {
        this.router.navigate(["/admin/user-accounts/locked-accounts"]);
    }
}
