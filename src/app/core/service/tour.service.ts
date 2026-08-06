import { Injectable, NgZone } from "@angular/core";
import { BehaviorSubject, Subject } from "rxjs";
import { take } from "rxjs/operators";
import { TourStep } from "../models/tour-step";

@Injectable({ providedIn: "root" })
export class TourService {
  steps: TourStep[] = [];
  currentIndex$ = new BehaviorSubject<number>(-1);
  expandRequest$ = new Subject<{ level1?: string; level2?: string }>();
  // Fires ONCE per step, only when the real element is confirmed visible and settled.
  // The overlay should only ever position itself in response to this.
  activeTarget$ = new Subject<HTMLElement | null>();

  constructor(private zone: NgZone) {}

  start(steps: TourStep[]): void {
    this.steps = steps;
    this.currentIndex$.next(0);
    this.goToStep(0);
  }

  next(): void {
    const nextIdx = this.currentIndex$.value + 1;
    if (nextIdx >= this.steps.length) {
      this.end();
    } else {
      this.currentIndex$.next(nextIdx);
      this.goToStep(nextIdx);
    }
  }

  prev(): void {
    const prevIdx = this.currentIndex$.value - 1;
    if (prevIdx >= 0) {
      this.currentIndex$.next(prevIdx);
      this.goToStep(prevIdx);
    }
  }

  private goToStep(index: number): void {
    const step = this.steps[index];
    if (!step) return;

    // Always resolve expand state explicitly, even to "undefined" — this clears
    // a previously-open accordion instead of leaving it open when the new step
    // doesn't need it, which was part of what made "back to step 1" feel stuck.
    this.requestExpand(step.expandLevel1, step.expandLevel2);

    this.zone.onStable.pipe(take(1)).subscribe(() => {
      this.resolveTarget(step.selector);
    });
  }

  private resolveTarget(selector: string, attempt = 0): void {
    const maxAttempts = 20;
    const el = document.querySelector(selector) as HTMLElement | null;

    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
      // Don't measure position until the scroll has actually stopped moving —
      // this is the piece that was missing before.
      this.waitForScrollSettle(() => this.activeTarget$.next(el));
      return;
    }

    if (attempt < maxAttempts) {
      setTimeout(() => this.resolveTarget(selector, attempt + 1), 50);
    } else {
      console.warn(`Tour: target not found after retries: ${selector}`);
      this.activeTarget$.next(null);
    }
  }

  private waitForScrollSettle(callback: () => void): void {
    let lastY = -1;
    let stableFrames = 0;
    const check = () => {
      const y = window.scrollY;
      const stable = Math.abs(y - lastY) < 1;
      stableFrames = stable ? stableFrames + 1 : 0;
      lastY = y;
      if (stableFrames >= 3) {
        callback();
      } else {
        requestAnimationFrame(check);
      }
    };
    requestAnimationFrame(check);
  }

  end(): void {
    this.currentIndex$.next(-1);
    this.steps = [];
  }

  requestExpand(level1?: string, level2?: string): void {
    this.expandRequest$.next({ level1, level2 });
  }

  getAdjustedPlacement(step: TourStep, index: number): string {
    return index % 2 === 0 ? 'right-start' : 'right-end';
  }

  get isRunning(): boolean {
    return this.currentIndex$.value >= 0;
  }
}