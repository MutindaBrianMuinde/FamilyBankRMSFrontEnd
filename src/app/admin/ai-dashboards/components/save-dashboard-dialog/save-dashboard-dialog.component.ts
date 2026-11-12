import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { trigger, transition, style, animate } from '@angular/animations';

export interface SaveDashboardFormValue {
  name: string;
  description: string;
}

/**
 * SaveDashboardDialogComponent
 *
 * Floating card dialog for naming and saving an AI-generated dashboard.
 * Appears 4 seconds after an unsaved AI dashboard tab renders, or immediately
 * when the user explicitly clicks "Save".
 *
 * Emits:
 *   saved(value)    — user clicked Save with valid name
 *   dismissed       — user clicked "Not now"
 */
@Component({
  selector: 'app-save-dashboard-dialog',
  standalone: false,
  templateUrl: './save-dashboard-dialog.component.html',
  animations: [
    trigger('slideUp', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(16px)' }),
        animate('220ms ease-out', style({ opacity: 1, transform: 'translateY(0)' })),
      ]),
      transition(':leave', [
        animate('180ms ease-in', style({ opacity: 0, transform: 'translateY(8px)' })),
      ]),
    ]),
  ],
})
export class SaveDashboardDialogComponent implements OnChanges {
  /** Pre-fill the name field with the LLM-generated title. */
  @Input() suggestedName = '';
  @Input() saving = false;

  @Output() saved = new EventEmitter<SaveDashboardFormValue>();
  @Output() dismissed = new EventEmitter<void>();

  form: FormGroup;

  constructor(private fb: FormBuilder) {
    this.form = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(100)]],
      description: ['', Validators.maxLength(300)],
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['suggestedName']?.currentValue) {
      this.form.patchValue({ name: this.suggestedName });
    }
  }

  onSave(): void {
    if (this.form.invalid || this.saving) return;
    this.saved.emit(this.form.value as SaveDashboardFormValue);
  }

  onDismiss(): void {
    this.dismissed.emit();
  }
}
