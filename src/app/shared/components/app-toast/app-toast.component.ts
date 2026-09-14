import { ApplicationRef, ChangeDetectionStrategy, Component, ElementRef, Renderer2 } from '@angular/core';
import { ToastNoAnimation, ToastPackage, ToastrService } from 'ngx-toastr';
import { NotificationToastData } from 'src/app/data/services/notification-toast.service';

/** Must match the `app-toast-fly-out` animation duration in styles.scss. */
const EXIT_ANIMATION_MS = 400;

/**
 * Custom ngx-toastr toast: a compact card with a coloured type icon and no
 * progress bar. It extends `ToastNoAnimation` so the entrance/exit motion is
 * driven entirely by CSS keyframes (see `.toast-container .ngx-toastr` in
 * styles.scss) instead of the deprecated `@angular/animations` API.
 */
@Component({
  selector: '[app-toast-component]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="app-toast__icon" aria-hidden="true">
      @switch (toastPackage.toastType) {
        @case ('toast-success') {
          <svg viewBox="0 0 24 24" width="20" height="20">
            <circle cx="12" cy="12" r="11" fill="currentColor" />
            <path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.2"
              stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        }
        @case ('toast-error') {
          <svg viewBox="0 0 24 24" width="20" height="20">
            <circle cx="12" cy="12" r="11" fill="currentColor" />
            <path d="M8.5 8.5l7 7M15.5 8.5l-7 7" fill="none" stroke="#fff" stroke-width="2.2"
              stroke-linecap="round" />
          </svg>
        }
        @case ('toast-warning') {
          <svg viewBox="0 0 24 24" width="20" height="20">
            <circle cx="12" cy="12" r="11" fill="currentColor" />
            <path d="M12 6.5v7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" />
            <circle cx="12" cy="17" r="1.3" fill="#fff" />
          </svg>
        }
        @default {
          <svg viewBox="0 0 24 24" width="20" height="20">
            <circle cx="12" cy="12" r="11" fill="currentColor" />
            <path d="M12 10.5v7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" />
            <circle cx="12" cy="7" r="1.3" fill="#fff" />
          </svg>
        }
      }
    </span>

    <div class="app-toast__body">
      @if (title) {
        <div class="app-toast__title" [attr.aria-label]="title">{{ title }}</div>
      }
      @if (data; as d) {
        <div role="alert" class="app-toast__message" [attr.aria-label]="message">
          <span class="toast-entity">{{ d.subject }}</span> {{ d.status }}
        </div>
      } @else if (message) {
        <div role="alert" class="app-toast__message" [attr.aria-label]="message">{{ message }}</div>
      }
    </div>
  `,
})
export class AppToastComponent extends ToastNoAnimation {
  /**
   * Structured real-time-notification payload, when present. Bound (and escaped)
   * by interpolation above instead of the old HTML-string + innerHTML path.
   */
  get data(): NotificationToastData | null {
    return (this.toastPackage.config.payload as NotificationToastData) ?? null;
  }

  constructor(
    toastrService: ToastrService,
    toastPackage: ToastPackage,
    appRef: ApplicationRef,
    private readonly host: ElementRef<HTMLElement>,
    private readonly renderer: Renderer2,
  ) {
    super(toastrService, toastPackage, appRef);
  }

  /**
   * `ToastNoAnimation` removes the toast immediately, so there is no chance for
   * an exit animation to play. We flag the host with `app-toast--leaving` (which
   * triggers the CSS slide-out) and defer the actual removal until it finishes.
   */
  private leaving = false;

  override remove(): void {
    if (this.leaving || this.state() === 'removed') {
      return;
    }
    this.leaving = true;
    this.renderer.addClass(this.host.nativeElement, 'app-toast--leaving');
    setTimeout(() => super.remove(), EXIT_ANIMATION_MS);
  }
}
