import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { ZardButtonComponent } from '@/shared/zard/button/button.component';
import { ZardCardImports } from '@/shared/zard/card/card.imports';
import { ZardFieldImports } from '@/shared/zard/field/field.imports';
import { ZardInputComponent } from '@/shared/zard/input/input.component';

@Component({
  selector: 'lib-signup-01',
  imports: [ReactiveFormsModule, ZardButtonComponent, ZardInputComponent, ...ZardCardImports, ...ZardFieldImports],
  templateUrl: './signup-01.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Signup01Component {
  protected readonly isLoading = signal(false);

  protected readonly signupForm = new FormGroup({
    name: new FormControl('', [Validators.required]),
    email: new FormControl('', [Validators.required, Validators.email]),
    password: new FormControl('', [Validators.required, Validators.minLength(8)]),
    confirmPassword: new FormControl('', [Validators.required, Validators.minLength(8)]),
  });

  protected onSubmit(): void {
    if (this.signupForm.invalid) {
      this.signupForm.markAllAsTouched();
      return;
    }
    this.isLoading.set(true);
  }
}
