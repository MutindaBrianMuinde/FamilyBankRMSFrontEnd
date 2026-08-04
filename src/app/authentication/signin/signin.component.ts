import { Component, OnInit } from "@angular/core";
import { UntypedFormBuilder, UntypedFormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Inactivity } from "src/app/authservices/inactivity-service/inactivity";
import { AuthService } from "src/app/core/service/auth.service";
import { TokenStorageService } from "src/app/core/service/token-storage.service";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { UnsubscribeOnDestroyAdapter } from "src/app/shared/UnsubscribeOnDestroyAdapter";

@Component({
    selector: "app-signin",
    templateUrl: "./signin.component.html",
    styleUrls: [], 
    standalone: false
})
export class SigninComponent
    extends UnsubscribeOnDestroyAdapter
    implements OnInit {
    authForm: UntypedFormGroup;
    submitted = false;
    loading = false;
    error = "";
    hide = true;

    constructor(
        private formBuilder: UntypedFormBuilder,
        private route: ActivatedRoute,
        private router: Router,
        private authService: AuthService,
        private tokenStorage: TokenStorageService,
        private inactivityService: Inactivity,
        private snackbar: SnackbarService
    ) {
        super();

    }
  
    ngOnInit() {
        // Safety guard: hard reload resets all service state, but force-clear warning
        // flags here in case a future code path reaches signin without a full reload.
        this.inactivityService.isWarning$.next(false);
        this.inactivityService.timeUntilLogout$.next(60000);

        history.pushState(null, '', window.location.href);
        window.onpopstate = () => {
            history.pushState(null, '', window.location.href);
        };

        this.authForm = this.formBuilder.group({
            eHolder: ["", [Validators.required, Validators.email]],
            pHolder: ["", Validators.required],
            rememberMe: [false]
            
        });
    }

    ngOnDestroy(): void {
        window.onpopstate = null;
    }
    markAsTouched(controlName: string) {
  this.authForm.get(controlName)?.markAsTouched();
}

    get f() {
        return this.authForm.controls;
    }

    onSubmit() {
        this.submitted = true;
        this.loading = true;
        this.error = "";
        if (this.authForm.invalid) {
            return;
        } else {
            const auth = {
                email: this.authForm.value.eHolder,
                password: this.authForm.value.pHolder
            }
            this.authService.login(auth).subscribe({
                next: (res) => {
                        const user = {
                            email: this.authForm.value.eHolder,
                            hasAcceptedTerms: res.hasAcceptedTerms
                        }
                        this.tokenStorage.saveUser(user);
                        this.tokenStorage.saveTokenDetails({iat: res?.iat, expat: res?.expat});
                        this.inactivityService.start();
                        this.router.navigate(["/authentication/otp"], {
                            state: {
                                data: [""]
                            }
                        }).then(() => {
                            this.loading = false;
                        });
                        this.submitted = false;
                },
                error: (err) => {
                    console.log(err);
                    this.snackbar.alertError(err?.error?.message ?? "An error occurred during login.");
                    this.submitted = false;
                    this.loading = false;
                },
            });
        }
    }
}