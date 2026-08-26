import { Component, OnDestroy, OnInit } from "@angular/core";
import { UntypedFormControl, UntypedFormGroup, Validators } from "@angular/forms";
import { AuthService } from "../../core/service/auth.service";
import { Router } from "@angular/router";
import { TokenStorageService } from "../../core/service/token-storage.service";
import { UserService } from "../../data/services/user.service";
import { AccessPolicy } from "src/app/admin/access-policy/data/access-policy-service/access-policy";
import { first, firstValueFrom, Subscription } from "rxjs";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { Inactivity } from "src/app/authservices/inactivity-service/inactivity";

@Component({
  selector: "app-otp",
  templateUrl: "./otp.component.html",
  styleUrls: ["./otp.component.css"],
  standalone: false
})
export class OtpComponent implements OnInit, OnDestroy {
  otpForm: UntypedFormGroup = new UntypedFormGroup({
    otp: new UntypedFormControl("", [Validators.required, Validators.minLength(6)]),
  });
  error: string;
  loading: boolean = false;
  resendingOtp: boolean = false;
  firstTimeLogin: any;
  hasAcceptedTerms: any;
  private validateSub: Subscription | null = null;
  private resendSub: Subscription | null = null;

  constructor(
    private _auth: AuthService,
    private _router: Router,
    private _tokenStorage: TokenStorageService,
    private _userService: UserService,
    private accessPolicyService: AccessPolicy,
    private snackbar: NotificationToastService,
    private inactivityService: Inactivity,
    private authService: AuthService
  ) { }

  ngOnInit(): void {
    this.hasAcceptedTerms = this._tokenStorage.getUser().hasAcceptedTerms;
    this.startResendTimer();
  }

  ngOnDestroy(): void {
    clearInterval(this.resendInterval);
    this.validateSub?.unsubscribe();
    this.resendSub?.unsubscribe();
  }

  async validateOtp() {
    this.loading = true;
    const user = this._tokenStorage.getUser();
    this.validateSub = this._auth.verifyOtp({ otp: this.otpForm.value.otp, email: user.email }).subscribe({
      next: async (res) => {
        if (!!res && res.status == 200) {
          this._tokenStorage.saveUser(res.user);
          this._tokenStorage.saveTokenDetails({iat: res?.iat, expat: res?.expat});
          this.firstTimeLogin = res?.user?.firstLogin;

          this.inactivityService.start();
          //Navigation Logic
          if (this.firstTimeLogin === 1) {
            this.snackbar.alertSuccess(res?.message)
            console.log("Navigate to change password")
            this._router.navigateByUrl("/change-password").then(() => {
              this.loading = false;
            });
          } else {
            await this.getRolePolicies(res?.user?.roles?.id);
            this.snackbar.alertSuccess(res?.message)
          }
        }
      },
      error: (err) => {
        this.snackbar.alertError(err?.error?.message)
        this.error = err?.error?.message;
        this.loading = false;
      },
    });
  }



  async getRolePolicies(roleId: number) {
    this.loading = true;

    try {
      const params = { roleId };

      const response: any = await firstValueFrom(
        this.accessPolicyService.getRolePolicies(params)
      );

      console.log('Fetched access policies:', response.result);

      this.accessPolicyService.storeRolePolicies(response);

      await this._router.navigate(['/recon-dashboard/home'], {
        state: {
          data: ['']
        }
      });

    } catch (error) {
      console.error('error loading access policies', error);
    } finally {
      this.loading = false;
    }
  }

  resendOtp() {
    if(this.resendTimer > 0) return; // Prevent resending if timer is still active
    this.resendingOtp = true;
    const user = this._tokenStorage.getUser()
    this.resendSub?.unsubscribe();
    this.resendSub = this._auth.resendOtp({ email: user.email }).subscribe({
      next: (res) => {
        this.loading = false;
        this.resendingOtp = false;
        this._tokenStorage.saveTokenDetails(res.authToken);
        this.startResendTimer();
      },
      error: (err) => {
        this.resendingOtp = false;
        this.error = "Could not resend OTP try again later";
      },
      complete: () => {(this.loading = false); this.resendingOtp=false}
    });
  }


  resendTimer: number = 0;       // seconds remaining
  resendInterval: any = null;

  // ==========================
  // Start countdown timer
  // ==========================
  startResendTimer() {
    this.resendTimer = 180; // 3 minutes

    this.resendInterval = setInterval(() => {
      this.resendTimer--;

      if (this.resendTimer <= 0) {
        clearInterval(this.resendInterval);
      }
    }, 1000);
  }

  // ==========================
  // Text to show on UI
  // ==========================
  get resendText(): string {
    if (this.resendTimer <= 0) {
      if(this.resendingOtp) {
        return 'Resending OTP...';
      }
      return 'Resend OTP';
    }

    if (this.resendTimer > 60) {
      const mins = Math.floor(this.resendTimer / 60);
      const secs = this.resendTimer % 60;

      return `Resend OTP in... ${mins} min${mins > 1 ? 's' : ''} ${secs} sec${secs > 1 ? 's' : ''}`;
    }

    return `Resend OTP in... ${this.resendTimer}s`;
  }



  acceptTerms(): void {
    this._userService.acceptTerms().subscribe({
      next: (res) => {
        this.hasAcceptedTerms = true;
      },
    });
  }

  backToLogin(){
    window.location.href = '/authentication/signin'
  }
}
