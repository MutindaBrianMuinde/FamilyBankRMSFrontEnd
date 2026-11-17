import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  computed,
  effect,
  inject,
  input,
  isDevMode,
  viewChild,
} from '@angular/core';
import {
  RiveCanvasComponent,
  Fit,
  Alignment,
} from '@grandgular/rive-angular-webgl2';

/**
 * Logical activity of the O11Y "Miko" mascot. Mirrors the `ActivityState` enum
 * authored in `src/assets/011y.riv` (cases: happy, sad, idle, thinking).
 */
export type MikoActivity = 'happy' | 'sad' | 'idle' | 'thinking';

/** All valid activities, handy for demos / iteration. */
export const MIKO_ACTIVITIES: readonly MikoActivity[] = ['happy', 'sad', 'idle', 'thinking'];

/**
 * The mascot has two modes backed by different artboards in the `.riv`:
 *
 * - **idle** → the `O11Y-Interactive` artboard driven by its `O11Y-Interact-Idle02`
 *   state machine, whose eyes track the pointer (we feed it the global cursor).
 * - **happy/sad/thinking** → the `O11Y` artboard, where we play the matching
 *   expression timeline. Those expressions don't exist on the interactive
 *   artboard, and this file's ViewModel/enum data binding isn't runtime-drivable,
 *   so named animations are the reliable way to switch the face.
 *
 * Only crossing the idle↔active boundary changes the artboard (one quick reload);
 * switching between expressions hot-swaps the animation with no reload.
 */
const EXPRESSION_ANIMATION: Record<Exclude<MikoActivity, 'idle'>, string> = {
  happy: 'Happy',
  sad: 'Sad',
  thinking: 'Thinking',
};
const INTERACTIVE_ARTBOARD = 'O11Y-Interactive';
const INTERACTIVE_STATE_MACHINE = 'O11Y-Interact-Idle02';
const EXPRESSION_ARTBOARD = 'O11Y';

/**
 * Reusable wrapper around the O11Y "Miko" Rive mascot (`src/assets/011y.riv`).
 * Set `[activity]` to reflect what the app is doing; the mascot follows the
 * cursor while idle and shows the matching expression while busy.
 */
@Component({
  selector: 'app-miko-mascot',
  standalone: true,
  imports: [RiveCanvasComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rive-canvas
      #rive
      class="miko-canvas"
      src="assets/011y.riv"
      [artboard]="artboard()"
      [stateMachines]="stateMachine()"
      [autoplay]="true"
      [fit]="Fit.Contain"
      [alignment]="Alignment.Center"
      (loaded)="onReady()"
      (loadError)="onLoadError($event)" />
  `,
  styles: [`
    :host { display: block; width: 100%; height: 100%; }
    .miko-canvas { display: block; width: 100%; height: 100%; }
  `],
})
export class MikoMascotComponent {
  /** Current mascot activity. Defaults to `idle`. */
  readonly activity = input<MikoActivity>('idle');

  private readonly rive = viewChild<RiveCanvasComponent>('rive');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly Fit = Fit;
  protected readonly Alignment = Alignment;

  /** Interactive (eyes-follow) artboard while idle; expression artboard otherwise. */
  protected readonly artboard = computed(() =>
    this.activity() === 'idle' ? INTERACTIVE_ARTBOARD : EXPRESSION_ARTBOARD,
  );
  /** The interactive artboard runs a state machine; the expression artboard is driven by named animations. */
  protected readonly stateMachine = computed(() =>
    this.activity() === 'idle' ? INTERACTIVE_STATE_MACHINE : undefined,
  );

  private rafId = 0;
  private latest: { x: number; y: number } | null = null;
  private removeMoveListener?: () => void;

  constructor() {
    // Play the matching expression whenever we're on the expression artboard.
    // Reading `isLoaded()` re-runs this as soon as a (re)load completes.
    effect(() => {
      const activity = this.activity();
      const canvas = this.rive();
      if (!canvas || !canvas.isLoaded()) return;
      if (activity === 'idle') return; // handled by the interactive state machine
      canvas.stopAnimation();
      canvas.playAnimation(EXPRESSION_ANIMATION[activity]);
    });

    // Feed the GLOBAL cursor position into the live canvas so the eyes follow it
    // anywhere on the page (Rive only tracks pointer events over the canvas
    // itself). Registered outside the Angular zone; throttled to one event/frame.
    this.zone.runOutsideAngular(() => {
      const onMove = (e: MouseEvent) => {
        this.latest = { x: e.clientX, y: e.clientY };
        if (!this.rafId) this.rafId = requestAnimationFrame(() => this.flushCursor());
      };
      document.addEventListener('mousemove', onMove, { passive: true });
      this.removeMoveListener = () => document.removeEventListener('mousemove', onMove);
    });

    this.destroyRef.onDestroy(() => {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.removeMoveListener?.();
    });
  }

  /**
   * Fires after every (re)load. On the expression artboard, play the current
   * expression now — covers the case where the artboard was just swapped and the
   * effect ran before the reload completed.
   */
  onReady(): void {
    const activity = this.activity();
    if (activity === 'idle') return;
    const canvas = this.rive();
    if (!canvas) return;
    canvas.stopAnimation();
    canvas.playAnimation(EXPRESSION_ANIMATION[activity]);
  }

  private flushCursor(): void {
    this.rafId = 0;
    const pos = this.latest;
    if (!pos) return;
    // Re-query each time: the canvas element is recreated when the artboard reloads.
    const canvas = this.host.nativeElement.querySelector('canvas');
    if (!canvas) return;
    for (const type of ['pointermove', 'mousemove']) {
      canvas.dispatchEvent(new MouseEvent(type, {
        clientX: pos.x, clientY: pos.y, bubbles: true, cancelable: true,
      }));
    }
  }

  onLoadError(err: Error): void {
    if (isDevMode()) {
      // eslint-disable-next-line no-console
      console.error('[MikoMascot] Rive load/validation error:', err);
    }
  }
}
