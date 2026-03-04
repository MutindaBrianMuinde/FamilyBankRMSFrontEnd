import { Component, OnInit } from "@angular/core";
import { UntypedFormControl, UntypedFormGroup, Validators } from "@angular/forms";
import { AuthService } from "../../core/service/auth.service";
import { Router } from "@angular/router";
import { TokenStorageService } from "../../core/service/token-storage.service";
import { UserService } from "../../data/services/user.service";
import { AccessPolicy } from "src/app/admin/access-policy/data/access-policy-service/access-policy";
import { first } from "rxjs";

@Component({
  selector: "app-otp",
  templateUrl: "./otp.component.html",
  styleUrls: ["./otp.component.css"],
  standalone: false
})
export class OtpComponent implements OnInit {
  otpForm: UntypedFormGroup = new UntypedFormGroup({
    otp: new UntypedFormControl("", [Validators.required, Validators.minLength(6)]),
  });
  error: string;
  loading: boolean = false;
  firstTimeLogin: any;
  hasAcceptedTerms: any;

  constructor(
    private _auth: AuthService,
    private _router: Router,
    private _tokenStorage: TokenStorageService,
    private _userService: UserService,
    private accessPolicyService: AccessPolicy
  ) { }

  ngOnInit(): void {
    this.hasAcceptedTerms = this._tokenStorage.getUser().hasAcceptedTerms;
  }

  validateOtp() {
    this.loading = true;
    const user = this._tokenStorage.getUser();
    this._auth.verifyOtp({ otp: this.otpForm.value.otp, email: user.email }).subscribe({
      next: (res) => {
        if (!!res && res.status == 200) {
          this._tokenStorage.saveUser(res.user);
          this._tokenStorage.saveToken(res.user.token);
          this._tokenStorage.saveRefreshToken(res.user.refreshToken);
          this.firstTimeLogin = res?.user?.firstLogin

          this.getRolePolicies(res?.user?.roles?.id);
        }
      },
      error: (err) => {
        this.error = err.message;
        this.loading = false;
      },
    });
  }


  getRolePolicies(roleId: number) {

    const params = { roleId: roleId };
    this.accessPolicyService.getRolePolicies(params).subscribe({
      next: (response: any) => {
        console.log("Fetched access policies:", response.result);
        const permissions = response.result
          ?.flatMap((policy: any) => policy.permissions)
          ?.map((perm: any) => perm.permissionName);

        this._tokenStorage.savePolicies(permissions);
        this.loading = false

        //Navigation Logic
        if (this.firstTimeLogin === 1) {
          console.log("Navigate to change password")
          this._router.navigateByUrl("/change-password").then(() => {
            this.loading = false;
          });
        } else {
          console.log("Navigate to the dashboard")
          this._router
            .navigate(["/recon-dashboard/home"], {
              state: {
                data: [""],
              },
            })
            .then(() => {
              this.loading = false;
            });
        }
      },
      error: (error: any) => {
        this.loading = false
        console.log('error loading access policies', error);

        //Navigation Logic
        if (this.firstTimeLogin == 1) {
          this._router.navigateByUrl("/change-password").then(() => {
            this.loading = false;
          });
        } else {
          this._router
            .navigate(["/recon-dashboard/home"], {
              state: {
                data: [""],
              },
            })
            .then(() => {
              this.loading = false;
            });
        }
      }
    })
  }

  resendOtp() {
    const user = this._tokenStorage.getUser()
    this._auth.resendOtp({ email: user.email }).subscribe({
      next: (res) => {
        this.loading = false;
        this._tokenStorage.saveToken(res.authToken);
      },
      error: (err) => {
        this.error = "Could not resend OTP try again later";
      },
      complete: () => (this.loading = false),
    });
  }

  acceptTerms(): void {
    this._userService.acceptTerms().subscribe({
      next: (res) => {
        this.hasAcceptedTerms = true;
      },
    });
  }
}
