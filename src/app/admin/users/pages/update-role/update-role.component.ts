import { Component, Inject, OnInit } from '@angular/core';
import { Account } from '../../data/types/account';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { UserError } from 'src/app/shared/data/error';
import { UserService } from 'src/app/data/services/user.service';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ResetPasswordComponent } from '../reset-password/reset-password.component';
import { RolesLookupComponent } from '../dialogs/roles-lookup/roles-lookup.component';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';

@Component({
  selector: 'app-update-role',
  standalone: false,
  templateUrl: './update-role.component.html',
  styleUrl: './update-role.component.sass'
})
export class UpdateRoleComponent implements OnInit {
  userForm: UntypedFormGroup;
  account: Account;
  loading = false;
  error = ""

  constructor(
    @Inject(MAT_DIALOG_DATA) private data: any,
    private userService: UserService,
    private snackbar: SnackbarService,
    private dialog: MatDialog,
    private fb: UntypedFormBuilder,
    private dialogRef: MatDialogRef<UpdateRoleComponent>) {
    this.account = data.account;
  }

submit(): void {
  if (this.userForm.invalid) {
    this.userForm.markAllAsTouched();
    return;
  }

  this.loading = true;

  const { roleId } = this.userForm.value;

  this.userService.updateUserRole(this.account.email, roleId).subscribe({
    next: (res) => {
      this.loading = false;

      if (res.statusCode === 200 || res.statusCode === 201) {
        this.snackbar.showNotification(
          "User role updated successfully.",
          "snackbar-success"
        );

        // Close dialog and pass `true` to indicate success
        this.dialogRef.close(true);
      } else {
        this.error = res.message || "Failed to update role";
      }
    },
    error: (error) => {
      this.loading = false;
      this.snackbar.showNotification(
        error?.message || "Failed to update role",
        "snackbar-error"
      );
      throw new UserError(error.message);
    }
  });
}

  ngOnInit(): void {
    this.userForm = this.fb.group({
      roleId: ["", [Validators.required]],
      roleName: ["", [Validators.required]],
    });
  }

  cancel(): void {
    if (this.loading) {
      return;
    }

    this.dialogRef.close(false);
  }


  roleLookup(): void {
    const dialogRef = this.dialog.open(RolesLookupComponent, {
      width: "800px",
      data: {
        action: "Roles Lookup",
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (!result || !result.data) return;

      this.userForm.patchValue({
        roleId: result.data.id,
        roleName: result.data.name,
      });
    });
  }
}
