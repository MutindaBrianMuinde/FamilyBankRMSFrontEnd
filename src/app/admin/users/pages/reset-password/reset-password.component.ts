import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Account } from "../../data/types/account";
import { UserService } from "../../../../data/services/user.service";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { UserError } from "../../../../shared/data/error";

@Component({
    selector: 'app-reset-password',
    templateUrl: './reset-password.component.html',
    styleUrls: ['./reset-password.component.sass'],
    standalone: false
})
export class ResetPasswordComponent implements OnInit {
    account: Account;
    loading = false;
    error = ""

    constructor(@Inject(MAT_DIALOG_DATA) private data: any, private userService: UserService, private snackbar: NotificationToastService, private dialogRef: MatDialogRef<ResetPasswordComponent>) {
        this.account = data.account;
    }

    submit(): void {
        this.loading = true;

        this.userService.resetUserPassword(this.account.email).subscribe({
            next: (res) => {
                if (res.statusCode == 200) {
                    this.snackbar.alertSuccess("Password reset email sent");
                } else {
                    this.error = res.message;
                }
            },
            error: (error) => {
                this.loading = false;
                this.dialogRef.close();
                throw new UserError(error.message);
            },
            complete: () => {
                this.loading = false
                this.dialogRef.close()
            }
        })
    }

    ngOnInit(): void {
    }

    cancel(): void {
    if (this.loading) {
        return; 
    }

    this.dialogRef.close(false);
}
}
