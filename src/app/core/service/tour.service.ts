import { Injectable } from "@angular/core";
import { BehaviorSubject, Subject } from "rxjs";
import { TourStep } from "../models/tour-step";

@Injectable({ providedIn: "root" })
export class TourService {
  steps: TourStep[] = [];
  currentIndex$ = new BehaviorSubject<number>(-1);
  expandRequest$ = new Subject<{ level1?: string; level2?: string }>();
  activeTarget$ = new Subject<HTMLElement | null>();
  resetRequest$ = new Subject<void>();

  // Auto-advance feature
  private autoAdvanceTimer: any = null;
  private _isAutoAdvanceEnabled = true;
  isAutoAdvanceEnabled$ = new BehaviorSubject<boolean>(true);
  readonly AUTO_ADVANCE_DELAY = 5000; // 5 seconds

 
  private generation = 0;

  get isAutoAdvanceEnabled(): boolean {
    return this._isAutoAdvanceEnabled;
  }

  start(steps: TourStep[]): void {
    this.steps = steps;
    // Reset auto-advance to enabled when starting a new tour
    this._isAutoAdvanceEnabled = true;
    this.isAutoAdvanceEnabled$.next(true);
    this.currentIndex$.next(0);
    this.goToStep(0);
  }

  // Called by auto-advance timer (doesn't disable auto-advance)
  next(): void {
    this.clearAutoAdvanceTimer();
    const nextIdx = this.currentIndex$.value + 1;
    if (nextIdx >= this.steps.length) {
      this.end();
    } else {
      this.currentIndex$.next(nextIdx);
      this.goToStep(nextIdx);
    }
  }

  manualNext(): void {
    this.disableAutoAdvance();
    this.next();
  }

  // Called by auto-advance or internal navigation (doesn't disable auto-advance)
  prev(): void {
    this.clearAutoAdvanceTimer();
    const prevIdx = this.currentIndex$.value - 1;
    if (prevIdx >= 0) {
      this.currentIndex$.next(prevIdx);
      this.goToStep(prevIdx);
    }
  }

 
  manualPrev(): void {
    this.disableAutoAdvance();
    this.prev();
  }

  end(): void {
    this.clearAutoAdvanceTimer();
    this.generation++; // invalidate any chain still in flight
    this.currentIndex$.next(-1);
    this.steps = [];
  }

  requestExpand(level1?: string, level2?: string): void {
    this.expandRequest$.next({ level1, level2 });
  }

  requestTourReset(): void {
    this.resetRequest$.next();
  }

  getAdjustedPlacement(step: TourStep, index: number): string {
    return index % 2 === 0 ? 'right-start' : 'right-end';
  }

  get isRunning(): boolean {
    return this.currentIndex$.value >= 0;
  }

  // -------------------------------------------------------------------
  // Auto-advance feature methods
  // -------------------------------------------------------------------

  private disableAutoAdvance(): void {
    this._isAutoAdvanceEnabled = false;
    this.isAutoAdvanceEnabled$.next(false);
    this.clearAutoAdvanceTimer();
    console.log('[tour] Auto-advance disabled due to manual navigation');
  }

  private clearAutoAdvanceTimer(): void {
    if (this.autoAdvanceTimer) {
      clearTimeout(this.autoAdvanceTimer);
      this.autoAdvanceTimer = null;
    }
  }

private startAutoAdvanceTimer(): void {
  this.clearAutoAdvanceTimer();

  // Don't auto-advance if disabled
  if (!this._isAutoAdvanceEnabled) return;

  const isLastStep = this.currentIndex$.value >= this.steps.length - 1;

  this.autoAdvanceTimer = setTimeout(() => {
    if (this._isAutoAdvanceEnabled && this.isRunning) {
      if (isLastStep) {
        console.log('[tour] Auto-closing tour after last step');
        this.end();
      } else {
        console.log('[tour] Auto-advancing to next step');
        this.next();
      }
    }
  }, this.AUTO_ADVANCE_DELAY);
}


  // -------------------------------------------------------------------
  // Core navigation → target resolution
  // -------------------------------------------------------------------

  private goToStep(index: number): void {
    const step = this.steps[index];
    if (!step) return;

    const myGeneration = ++this.generation;
    console.log(`[tour] goToStep(${index}) "${step.title}" selector="${step.selector}" gen=${myGeneration}`);

    // Always request expand/collapse first to ensure correct menu state
    // This collapses previous menus and expands the required ones
    this.requestExpand(step.expandLevel1, step.expandLevel2);

    // Small delay to allow DOM to settle after menu state change
    setTimeout(() => {
      if (myGeneration !== this.generation) return;

      // Case 1: element is already in the DOM and visible
      const immediate = document.querySelector(step.selector) as HTMLElement | null;
      if (immediate && this.isElementVisible(immediate)) {
        console.log(`[tour] "${step.title}" found immediately and visible`);
        this.finishResolve(immediate, myGeneration);
        return;
      }

      // Case 2: element doesn't exist yet or isn't visible — watch for it
      console.log(`[tour] "${step.title}" not found/visible, setting up observer`);
      this.watchForTarget(step.selector, myGeneration);
    }, 150);
  }

  private isElementVisible(el: HTMLElement): boolean {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.top >= 0;
  }

  /**Watches the DOM for the target selector to appear, using MutationObserver instead of guessing at Angular's render timing.*/
  private watchForTarget(selector: string, myGeneration: number): void {

    const timeoutMs = 3000;
    let settled = false;

    const observer = new MutationObserver(() => {
      if (myGeneration !== this.generation) {
        observer.disconnect();
        return;
      }
      const el = document.querySelector(selector) as HTMLElement | null;
      if (el) {
        settled = true;
        observer.disconnect();
        clearTimeout(timeoutHandle);
        console.log(`[tour] MutationObserver found "${selector}" gen=${myGeneration}`);
        this.finishResolve(el, myGeneration);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    const timeoutHandle = setTimeout(() => {
      if (settled || myGeneration !== this.generation) return;
      observer.disconnect();
      console.warn(`[tour] TIMEOUT: target never appeared for selector "${selector}" (gen=${myGeneration}). Check moduleName vs data-tour-target for whitespace/typos, or a permission filtering the item out.`);
      this.activeTarget$.next(null);
    
    }, timeoutMs);
  }

  /**
   * Once the element exists in the DOM, scroll it into view and wait
   * for the scroll to actually settle before publishing it — prevents
   * the overlay from positioning against a mid-scroll bounding rect.
   */
  private finishResolve(el: HTMLElement, myGeneration: number): void {
    el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    this.waitForScrollSettle(el, myGeneration, () => {
      if (myGeneration !== this.generation) return;
      console.log(`[tour] publishing activeTarget for gen=${myGeneration}`, el);
      this.activeTarget$.next(el);
      // Start auto-advance timer after target is resolved
      this.startAutoAdvanceTimer();
    });
  }

  private waitForScrollSettle(el: HTMLElement, myGeneration: number, callback: () => void): void {
    const scrollParent = this.getScrollParent(el);
    let lastPos = -1;
    let stableFrames = 0;
    let framesChecked = 0;
    const maxFrames = 120; // ~2s ceiling at 60fps so this can't hang forever either

    const check = () => {
      if (myGeneration !== this.generation) return;
      framesChecked++;
      const pos = scrollParent ? scrollParent.scrollTop : window.scrollY;
      const stable = Math.abs(pos - lastPos) < 1;
      stableFrames = stable ? stableFrames + 1 : 0;
      lastPos = pos;

      if (stableFrames >= 5 || framesChecked >= maxFrames) {
        callback();
      } else {
        requestAnimationFrame(check);
      }
    };
    requestAnimationFrame(check);
  }

  private getScrollParent(el: HTMLElement): HTMLElement | null {
    let node = el.parentElement;
    while (node) {
      const style = getComputedStyle(node);
      if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) {
        return node;
      }
      node = node.parentElement;
    }
    return null;
  }
}
