import { Component, OnInit } from "@angular/core";
import { UntypedFormBuilder, UntypedFormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { AuthService } from "src/app/core/service/auth.service";
import { TokenStorageService } from "src/app/core/service/token-storage.service";
import { UnsubscribeOnDestroyAdapter } from "src/app/shared/UnsubscribeOnDestroyAdapter";

@Component({
    selector: "app-signin",
    templateUrl: "./signin.component.html",
    styleUrls: [],  // Remove reference to CSS file since using Tailwind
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
        private tokenStorage: TokenStorageService
    ) {
        super();

    }
  
    ngOnInit() {

        // Push a dummy state to prevent back navigation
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

    //helper for better UX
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
                    if (!!res && res.status == 200) {
                        const user = {
                            email: this.authForm.value.eHolder,
                            hasAcceptedTerms: res.hasAcceptedTerms
                        }
                        this.tokenStorage.saveUser(user);
                        this.tokenStorage.saveToken(res.token);
                        this.router.navigate(["/authentication/otp"], {
                            state: {
                                data: [""]
                            }
                        }).then(() => {
                            this.loading = false;
                        });
                        this.submitted = false;
                    } else {
                        this.error = res.message;
                        this.submitted = false;
                        this.loading = false;
                    }
                },
                error: (err) => {
                    this.error = err;
                    this.submitted = false;
                    this.loading = false;
                },
            });
        }
    }
}