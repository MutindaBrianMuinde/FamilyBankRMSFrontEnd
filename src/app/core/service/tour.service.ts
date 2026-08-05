// tour.service.ts
import { Injectable } from "@angular/core";
import { BehaviorSubject, Subject } from "rxjs";
import { TourStep } from "../models/tour-step";

@Injectable({ providedIn: "root" })
export class TourService {
  steps: TourStep[] = [];
  currentIndex$ = new BehaviorSubject<number>(-1);
  expandRequest$ = new Subject<{ level1?: string; level2?: string }>();

  start(steps: TourStep[]): void {
    this.steps = steps;
    this.currentIndex$.next(0);
  }

  next(): void {
    const nextIdx = this.currentIndex$.value + 1;
    if (nextIdx >= this.steps.length) {
      this.end();
    } else {
      this.currentIndex$.next(nextIdx);
    }
  }

  prev(): void {
    const prevIdx = this.currentIndex$.value - 1;
    if (prevIdx >= 0) this.currentIndex$.next(prevIdx);
  }

  end(): void {
    this.currentIndex$.next(-1);
    this.steps = [];
  }

  requestExpand(level1?: string, level2?: string): void {
    this.expandRequest$.next({ level1, level2 });
  }

  // Helper method to determine placement dynamically (optional)
  getAdjustedPlacement(step: TourStep, index: number): string {
    // Example: Alternate between 'right-start' and 'right-end' for better spacing
    return index % 2 === 0 ? 'right-start' : 'right-end';
  }

  get isRunning(): boolean {
    return this.currentIndex$.value >= 0;
  }
}