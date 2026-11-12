import { Component, Output, EventEmitter, ElementRef, ViewChild } from '@angular/core';

export interface DashboardPromptSubmit {
  prompt: string;
}

/** Quick-idea chips shown below the input. */
const QUICK_IDEAS = [
  'Exception breakdown by module',
  'Reconciliation match rates this month',
  'HTTUM pending approval summary',
  'Settlement trends last 30 days',
  'ATM transaction volume by subsidiary',
];

/**
 * NewDashboardCanvasComponent
 *
 * The blank canvas shown when the user clicks "Create AI Dashboard" on the
 * landing tab strip. A centered prompt input (ChatGPT-style) with quick-idea
 * chips. On submit it emits the prompt text upward — the parent component
 * routes it through the chat/VISUALIZE pipeline.
 */
@Component({
  selector: 'app-new-dashboard-canvas',
  standalone: false,
  templateUrl: './new-dashboard-canvas.component.html',
})
export class NewDashboardCanvasComponent {
  @Output() promptSubmitted = new EventEmitter<DashboardPromptSubmit>();
  @ViewChild('promptInput') promptInput!: ElementRef<HTMLTextAreaElement>;

  promptText = '';
  quickIdeas = QUICK_IDEAS;

  get canSubmit(): boolean {
    return this.promptText.trim().length > 3;
  }

  submit(): void {
    if (!this.canSubmit) return;
    this.promptSubmitted.emit({ prompt: this.promptText.trim() });
  }

  useIdea(idea: string): void {
    this.promptText = idea;
    setTimeout(() => this.promptInput?.nativeElement?.focus(), 50);
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.submit();
    }
  }

  autoResize(event: Event): void {
    const el = event.target as HTMLTextAreaElement;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  }
}
