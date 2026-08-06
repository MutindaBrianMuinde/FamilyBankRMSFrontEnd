import { Injectable, NgZone } from "@angular/core";
import { BehaviorSubject, Subject } from "rxjs";
import { take } from "rxjs/operators";
import { TourStep } from "../models/tour-step";

@Injectable({ providedIn: "root" })
export class TourService {
  steps: TourStep[] = [];
  currentIndex$ = new BehaviorSubject<number>(-1);
  expandRequest$ = new Subject<{ level1?: string; level2?: string }>();
  activeTarget$ = new Subject<HTMLElement | null>();

  private generation = 0; // bumped on every navigation; stale chains check this before publishing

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

    const myGeneration = ++this.generation; // this navigation "owns" this token

    this.requestExpand(step.expandLevel1, step.expandLevel2);

    this.zone.onStable.pipe(take(1)).subscribe(() => {
      if (myGeneration !== this.generation) return; // a newer step started — abandon this chain
      this.resolveTarget(step.selector, myGeneration);
    });
  }

  private resolveTarget(selector: string, myGeneration: number, attempt = 0): void {
    if (myGeneration !== this.generation) return; // superseded — stop immediately, don't even query

    const maxAttempts = 20;
    const el = document.querySelector(selector) as HTMLElement | null;

    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
      this.waitForScrollSettle(el, myGeneration, () => {
        if (myGeneration !== this.generation) return; // check again — scroll settle takes real time
        this.activeTarget$.next(el);
      });
      return;
    }

    if (attempt < maxAttempts) {
      setTimeout(() => this.resolveTarget(selector, myGeneration, attempt + 1), 50);
    } else {
      console.warn(`Tour: target not found after retries: ${selector}`);
      if (myGeneration !== this.generation) return;
      this.activeTarget$.next(null);
      this.next();
    }
  }

  private waitForScrollSettle(el: HTMLElement, myGeneration: number, callback: () => void): void {
    const scrollParent = this.getScrollParent(el);
    let lastPos = -1;
    let stableFrames = 0;

    const check = () => {
      if (myGeneration !== this.generation) return; // abandon mid-check if superseded
      const pos = scrollParent ? scrollParent.scrollTop : window.scrollY;
      const stable = Math.abs(pos - lastPos) < 1;
      stableFrames = stable ? stableFrames + 1 : 0;
      lastPos = pos;
      if (stableFrames >= 5) {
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

  end(): void {
    this.generation++; // invalidate any chain still in flight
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