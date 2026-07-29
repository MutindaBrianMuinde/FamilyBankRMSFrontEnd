// core/service/tour.service.ts
import { Injectable } from "@angular/core";
import { BehaviorSubject } from "rxjs";
import { TourStep } from "../models/tour-step";

@Injectable({ providedIn: "root" })
export class TourService {
  steps: TourStep[] = [];
  currentIndex$ = new BehaviorSubject<number>(-1); // -1 = not running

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

  get isRunning(): boolean {
    return this.currentIndex$.value >= 0;
  }
}