import { Component, OnInit } from "@angular/core";
import {
  AbstractControl,
  UntypedFormBuilder,
  UntypedFormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from "@angular/forms";
import { takeUntil } from "rxjs";
import { BaseComponent } from "../../../../shared/components/base/base.component";
import { NotificationToastService as NotificationService } from "../../../../data/services/notification-toast.service";
import { SnackbarService } from "../../../../shared/services/snackbar.service";
import { ActivatedRoute, Router } from "@angular/router";
import { AuthService } from "../../../../core/service/auth.service";
import { TokenStorageService } from "../../../../core/service/token-storage.service";
import { User } from "../../../../core/models/user";
import {UserError} from "../../../../shared/data/error";
import { AccessPolicy } from "src/app/admin/access-policy/data/access-policy-service/access-policy";

@Component({
    selector: "app-change-password",
    templateUrl: "./change-password.component.html",
    styleUrls: ["./change-password.component.scss"],
    standalone: false
})
export class ChangePasswordComponent extends BaseComponent implements OnInit {
  updatePassword: UntypedFormGroup;
  hide: boolean = true;
  token: String;

  loading = false;
  error = "";

  constructor(
    private _formBuilder: UntypedFormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    // private authService: AuthService,
    private authService: AuthService,
    private snackbar: SnackbarService,
    private notificationAPI: NotificationService,
    private accessPolicyService: AccessPolicy,
    private tokenStorage: TokenStorageService
  ) {
    super();
    this.updatePassword = this._formBuilder.group({
      oldPassword: ["", [Validators.required]],
      newPassword: ["", [Validators.required, this.passwordValidation()]],
      confirmPassword: ["", [this.passwordValidation()]],
    });
  }

  ngOnInit() {
    this.route.params.pipe(takeUntil(this.subject)).subscribe((param) => {
      console.log(param.token);
      this.token = param.token;
    });

    console.log(this.updatePassword.value);
  }

  get f() {
    return this.updatePassword.controls;
  }
  
onSubmit() {
  this.loading = true;

  const user = {
    email: this.tokenStorage.getUser().email,
    password: this.updatePassword.value.newPassword,
    previousPassword: this.updatePassword.value.oldPassword,
  };

    this.authService.changePassword(user).subscribe(
      (res) => {
        console.log(res);
        if (res.statusCode == 200) {
          this.snackbar.showNotification(res.message, "snackbar-success");
          const currentUser = this.tokenStorage.getUser();
          this.tokenStorage.saveUser(currentUser);
          this.getRolePolicies(currentUser.roles.id);
        }else {
          this.loading = false; 
          this.snackbar.alertError(res.message);
        }
      },
      (err) => {
        this.snackbar.showNotification(err.error.error, "snackbar-danger");
        this.loading = false;
        throw new UserError(err.message);

      }
    );
  }

  
  getRolePolicies(roleId: number) {

    const params = { roleId: roleId };
    this.accessPolicyService.getRolePolicies(params).subscribe({
      next: (response: any) => {
        console.log("Fetched access policies:", response.result);
        this.accessPolicyService.storeRolePolicies(response);
        this.router
            .navigate(["/recon-dashboard/home"], {
              state: {
                data: [""],
              },
            })
            .then(() => {
              this.loading = false;
            });
      },
      error: (error: any) => {
        this.loading = false
        console.log('error loading access policies', error);

        this.router
            .navigate(["/recon-dashboard/home"], {
              state: {
                data: [""],
              },
            })
            .then(() => {
              this.loading = false;
            });
      }
    })
  }

  passwordValidation(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const forbidden =
        /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[a-zA-Z]).{12,60}$/.test(
          control.value
        );
      return !forbidden ? { forbiddenName: { value: control.value } } : null;
    };
  }

  get passwordFormField() {
    return this.updatePassword.get('newPassword');
  }
}
