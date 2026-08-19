import { Component, OnDestroy, OnInit, HostListener } from "@angular/core";
import { Subscription } from "rxjs";
import { TourService } from "src/app/core/service/tour.service";
import { TourStep } from "src/app/core/models/tour-step";

@Component({
  selector: "app-tour-overlay",
  templateUrl: "./tour-overlay.component.html",
  styleUrls: ["./tour-overlay.component.scss"],
  standalone: false,
})
export class TourOverlayComponent implements OnInit, OnDestroy {
  step: TourStep | null = null;
  stepIndex = -1;
  totalSteps = 0;
  targetFound = false;
  resolving = false; // true while waiting for the next target — used to fade, not unmount
  isAutoAdvanceEnabled = true;

  spotlight = { top: 0, left: 0, width: 0, height: 0 };
  tooltipStyle: any = {};

  private indexSub: Subscription;
  private targetSub: Subscription;
  private autoAdvanceSub: Subscription;
  private lastEl: HTMLElement | null = null;

  constructor(public tourService: TourService) {}

  ngOnInit(): void {
    this.indexSub = this.tourService.currentIndex$.subscribe((idx) => {
      this.stepIndex = idx;
      this.totalSteps = this.tourService.steps.length;
      this.step = idx >= 0 ? this.tourService.steps[idx] : null;
      if (this.step) {
        this.resolving = true; // fade out old spotlight, keep it mounted
      } else {
        this.targetFound = false;
        this.resolving = false;
      }
    });

    this.targetSub = this.tourService.activeTarget$.subscribe((el) => {
      this.lastEl = el;
      if (el && this.step) {
        this.positionOverlay(el);
        this.targetFound = true;
        this.resolving = false; // fade back in, now at the correct position
      } else {
        this.targetFound = false;
        this.resolving = false;
        console.warn(`Tour: could not resolve target for "${this.step?.title}" — selector "${this.step?.selector}" not found.`);
      }
    });

    // Subscribe to auto-advance status changes
    this.autoAdvanceSub = this.tourService.isAutoAdvanceEnabled$.subscribe((enabled) => {
      this.isAutoAdvanceEnabled = enabled;
    });
  }

  ngOnDestroy(): void {
    this.indexSub?.unsubscribe();
    this.targetSub?.unsubscribe();
    this.autoAdvanceSub?.unsubscribe();
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    if (this.lastEl) this.positionOverlay(this.lastEl);
  }

  private positionOverlay(el: HTMLElement): void {
    const rect = el.getBoundingClientRect();
    const pad = 8;
    this.spotlight = {
      top: rect.top - pad,
      left: rect.left - pad,
      width: rect.width + pad * 2,
      height: rect.height + pad * 2,
    };

    const placement = this.step?.placement ?? "right";
    const gap = 16;
    if (placement === "bottom") {
      this.tooltipStyle = { top: `${this.spotlight.top + this.spotlight.height + gap}px`, left: `${this.spotlight.left}px` };
    } else if (placement === "top") {
      this.tooltipStyle = { top: `${this.spotlight.top - gap}px`, left: `${this.spotlight.left}px`, transform: "translateY(-100%)" };
    } else if (placement === "left") {
      this.tooltipStyle = { top: `${this.spotlight.top}px`, left: `${this.spotlight.left - gap}px`, transform: "translateX(-100%)" };
    } else {
      this.tooltipStyle = { top: `${this.spotlight.top}px`, left: `${this.spotlight.left + this.spotlight.width + gap}px` };
    }
  }

  // Manual navigation methods - these disable auto-advance
  next(): void { this.tourService.manualNext(); }
  prev(): void { this.tourService.manualPrev(); }
  skip(): void { this.tourService.end(); }
}
