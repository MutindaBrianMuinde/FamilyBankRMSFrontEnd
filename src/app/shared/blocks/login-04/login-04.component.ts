import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { ZardButtonComponent } from '@/shared/zard/button/button.component';
import { ZardCardImports } from '@/shared/zard/card/card.imports';
import { ZardFieldImports } from '@/shared/zard/field/field.imports';
import { ZardInputComponent } from '@/shared/zard/input/input.component';

@Component({
  selector: 'lib-login-04',
  imports: [ReactiveFormsModule, ZardButtonComponent, ZardInputComponent, ...ZardCardImports, ...ZardFieldImports],
  templateUrl: './login-04.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login04Component {
  protected readonly isLoading = signal(false);

  protected readonly loginForm = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email]),
    password: new FormControl('', [Validators.required, Validators.minLength(8)]),
  });

  protected onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }
    this.isLoading.set(true);
  }
}
