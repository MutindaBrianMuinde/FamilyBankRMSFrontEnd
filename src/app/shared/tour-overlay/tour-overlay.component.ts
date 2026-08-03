import { Component, HostListener, OnDestroy, OnInit } from "@angular/core";
import { Subscription } from "rxjs";
import { TourService } from "src/app/core/service/tour.service";
import { TourStep } from "src/app/core/models/tour-step";

@Component({
  selector: "app-tour-overlay",
  templateUrl: "./tour-overlay.component.html",
  styleUrls: ["./tour-overlay.component.scss"],
  standalone: false,
})
// export class TourOverlayComponent implements OnInit, OnDestroy {
export class TourOverlayComponent implements OnInit {
  step: TourStep | null = null;
  stepIndex = -1;
  totalSteps = 0;

  spotlight = { top: 0, left: 0, width: 0, height: 0 };
  tooltipStyle: any = {};

  private sub: Subscription;

  constructor(public tourService: TourService) { }

  // ngOnInit(): void {
  //   this.sub = this.tourService.currentIndex$.subscribe((idx) => {
  //     this.stepIndex = idx;
  //     this.totalSteps = this.tourService.steps.length;
  //     this.step = idx >= 0 ? this.tourService.steps[idx] : null;
  //     if (this.step) {
  //       // wait a tick so any collapsed menus/routes referenced by the step have rendered
  //       setTimeout(() => this.positionOverlay(), 50);
  //     }
  //   });
  // }



  ngOnInit(): void {
  this.sub = this.tourService.currentIndex$.subscribe((idx) => {
    this.stepIndex = idx;
    this.totalSteps = this.tourService.steps.length;
    this.step = idx >= 0 ? this.tourService.steps[idx] : null;

    if (this.step) {
      if (this.step.expandLevel1 || this.step.expandLevel2) {
        this.tourService.requestExpand(this.step.expandLevel1, this.step.expandLevel2);
        // give Angular time to render the newly-expanded *ngIf block
        setTimeout(() => this.positionOverlay(), 150);
      } else {
        setTimeout(() => this.positionOverlay(), 50);
      }
    }
  });
}

  @HostListener("window:resize")
  onResize(): void {
    if (this.step) this.positionOverlay();
  }

  private positionOverlay(): void {
    if (!this.step) return;
    const el = document.querySelector(this.step.selector) as HTMLElement;
    if (!el) {
      console.warn(`Tour target not found: ${this.step.selector}`);
      this.tourService.next(); // skip missing steps instead of stalling the tour
      return;
    }

    el.scrollIntoView({ block: "center", behavior: "smooth" });

    setTimeout(() => {
      const rect = el.getBoundingClientRect();
      const pad = 8;
      this.spotlight = {
        top: rect.top - pad,
        left: rect.left - pad,
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
      };

      const placement = this.step.placement ?? "bottom";
      const gap = 16;
      if (placement === "bottom") {
        this.tooltipStyle = { top: `${this.spotlight.top + this.spotlight.height + gap}px`, left: `${this.spotlight.left}px` };
      } else if (placement === "top") {
        this.tooltipStyle = { top: `${this.spotlight.top - gap}px`, left: `${this.spotlight.left}px`, transform: "translateY(-100%)" };
      } else if (placement === "right") {
        this.tooltipStyle = { top: `${this.spotlight.top}px`, left: `${this.spotlight.left + this.spotlight.width + gap}px` };
      } else {
        this.tooltipStyle = { top: `${this.spotlight.top}px`, left: `${this.spotlight.left - gap}px`, transform: "translateX(-100%)" };
      }
    }, 260); // matches scrollIntoView smooth duration roughly
  }

  next(): void { this.tourService.next(); }
  prev(): void { this.tourService.prev(); }
  skip(): void { this.tourService.end(); }
}