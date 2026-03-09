import {
  Directive,
  ElementRef,
  AfterViewInit,
  OnDestroy,
  Input,
  Renderer2,
  QueryList,
  ContentChildren,
  ViewChild,
  ViewContainerRef,
  ComponentRef,
  EmbeddedViewRef,
} from '@angular/core';
import { BehaviorSubject, Subject, fromEvent } from 'rxjs';
import { debounceTime, takeUntil } from 'rxjs/operators';

interface ScrollConfig {
  scrollDistance?: number; // pixels to scroll per click
  arrowClass?: string;
  scrollSpeed?: number; // ms for smooth scroll animation
  hideArrowsWhenNoOverflow?: boolean;
}


@Directive({
  selector: '[appHorizontalScroll]',
  standalone: false,
})
export class HorizontalScrollDirective implements AfterViewInit, OnDestroy {
  @Input() scrollConfig: ScrollConfig = {
    scrollDistance: 200,
    scrollSpeed: 300,
    hideArrowsWhenNoOverflow: true,
  };

  canScrollLeft$ = new BehaviorSubject(false);
  canScrollRight$ = new BehaviorSubject(true);

  private scrollContainer: HTMLElement;
  private leftArrowBtn: HTMLElement;
  private rightArrowBtn: HTMLElement;
  private wrapper: HTMLElement;
  private destroy$ = new Subject<void>();

  constructor(
    private elementRef: ElementRef,
    private renderer: Renderer2
  ) { }

  ngAfterViewInit() {
    this.initializeScroll();
    this.attachEventListeners();
    this.checkScrollPosition();

    // Check on window resize
    fromEvent(window, 'resize')
      .pipe(debounceTime(150), takeUntil(this.destroy$))
      .subscribe(() => this.checkScrollPosition());
  }

  private initializeScroll() {
    const hostElement = this.elementRef.nativeElement;

    // Create wrapper with flex layout
    this.wrapper = this.renderer.createElement('div');
    this.addClasses(this.wrapper, ['horizontal-scroll-wrapper', 'flex', 'items-center', 'gap-2', 'w-full']);

    // Create left arrow button
    this.leftArrowBtn = this.renderer.createElement('button');
    this.addClasses(this.leftArrowBtn, ['scroll-arrow-btn', 'scroll-arrow-left']);
    this.renderer.setProperty(this.leftArrowBtn, 'innerHTML', this.getArrowSVG('left'));
    this.applyArrowClasses(this.leftArrowBtn);

    // Create scroll container
    this.scrollContainer = this.renderer.createElement('div');
    this.addClasses(this.scrollContainer, [
      'scroll-container',
      'items-center',
      'overflow-x-auto',
      'overflow-y-hidden',
      'scroll-smooth',
      'flex-1',
      'flex-nowrap',
      'scrollbar-hide',
    ]);

    // Create right arrow button
    this.rightArrowBtn = this.renderer.createElement('button');
    this.addClasses(this.rightArrowBtn, ['scroll-arrow-btn', 'scroll-arrow-right']);
    this.renderer.setProperty(this.rightArrowBtn, 'innerHTML', this.getArrowSVG('right'));
    this.applyArrowClasses(this.rightArrowBtn);

    // Move original content into scroll container
    const childNodes = Array.from(hostElement.childNodes);
    childNodes.forEach((node) => {
      this.renderer.appendChild(this.scrollContainer, node);
    });

    // Assemble: wrapper > [leftArrow, scrollContainer, rightArrow]
    this.renderer.appendChild(this.wrapper, this.leftArrowBtn);
    this.renderer.appendChild(this.wrapper, this.scrollContainer);
    this.renderer.appendChild(this.wrapper, this.rightArrowBtn);
    this.renderer.appendChild(hostElement, this.wrapper);

    // Inject global Tailwind-compatible styles for scrollbar hiding
    this.injectGlobalStyles();
  }

  private attachEventListeners() {
    this.renderer.listen(this.leftArrowBtn, 'click', () => this.scroll('left'));
    this.renderer.listen(this.rightArrowBtn, 'click', () => this.scroll('right'));

    // Listen to scroll events to update arrow visibility
    this.renderer.listen(this.scrollContainer, 'scroll', () => {
      this.checkScrollPosition();
    });
  }

  scroll(direction: 'left' | 'right') {
    const scrollDistance = this.scrollConfig.scrollDistance || 200;
    const currentScroll = this.scrollContainer.scrollLeft;
    const targetScroll =
      direction === 'left'
        ? currentScroll - scrollDistance
        : currentScroll + scrollDistance;

    this.scrollContainer.scrollTo({
      left: targetScroll,
      behavior: 'smooth',
    });

    // Update arrows immediately, then again after animation completes
    setTimeout(() => this.checkScrollPosition(), this.scrollConfig.scrollSpeed);
  }

  private checkScrollPosition() {
    const container = this.scrollContainer;
    const hasOverflow = container.scrollWidth > container.clientWidth;

    if (!hasOverflow) {
      this.canScrollLeft$.next(false);
      this.canScrollRight$.next(false);
      return;
    }

    const canScroll = {
      left: container.scrollLeft > 0,
      right: container.scrollLeft < container.scrollWidth - container.clientWidth - 10, // 10px buffer
    };

    this.canScrollLeft$.next(canScroll.left);
    this.canScrollRight$.next(canScroll.right);

    // Update button visibility
    this.updateArrowVisibility('left', canScroll.left);
    this.updateArrowVisibility('right', canScroll.right);
  }

  private updateArrowVisibility(direction: 'left' | 'right', canScroll: boolean) {
    const button = direction === 'left' ? this.leftArrowBtn : this.rightArrowBtn;

    if (canScroll) {
      this.removeClasses(button, ['opacity-30', 'pointer-events-none']);
      this.addClasses(button, ['opacity-100', 'pointer-events-auto']);
    } else {
      this.removeClasses(button, ['opacity-100', 'pointer-events-auto']);
      this.addClasses(button, ['opacity-30', 'pointer-events-none']);
    }
  }

  private applyArrowClasses(button: HTMLElement) {
    // Base Tailwind classes for arrow buttons
    this.addClasses(button, [
      'flex-shrink-0',
      'w-fit',
      'h-full',
      'border-0',
      'bg-[#2a5caa]',
      'text-white',
      'rounded-lg',
      'cursor-pointer',
      'flex',
      'items-center',
      'justify-center',
      'transition-all',
      'duration-200',
      'opacity-30',
      'pointer-events-none',
      'disabled:opacity-30',
      'disabled:pointer-events-none',
    ]);

    // Hover effects
    this.renderer.listen(button, 'mouseenter', () => {
      if (
        (button.classList.contains('scroll-arrow-left') &&
          this.canScrollLeft$.value) ||
        (button.classList.contains('scroll-arrow-right') && this.canScrollRight$.value)
      ) {
        this.addClasses(button, ['bg-blue-700', 'scale-105']);
      }
    });

    this.renderer.listen(button, 'mouseleave', () => {
      this.removeClasses(button, ['bg-blue-700', 'scale-105']);
      this.renderer.addClass(button, 'bg-[#2a5caa]');
    });
  }

  private injectGlobalStyles() {
    // Inject global styles for scrollbar hiding (works with Tailwind's scrollbar-hide class)
    const style = this.renderer.createElement('style');
    this.renderer.setProperty(
      style,
      'innerHTML',
      `
        /* Hide scrollbar for Chrome, Safari and Opera */
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        
        /* Ensure buttons don't stretch to fill container height */
        .scroll-container > * {
          height: auto !important;
          flex-shrink: 0;
        }

        /* Hide scrollbar for IE, Edge and Firefox */
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }

        /* Smooth scroll behavior */
        .scroll-smooth {
          scroll-behavior: smooth;
        }

        /* Prevent flex wrapping */
        .flex-nowrap {
          flex-wrap: nowrap;
        }
      `
    );
    document.head.appendChild(style);
  }

  private addClasses(element: HTMLElement, classes: string[]) {
    classes.forEach((cls) => this.renderer.addClass(element, cls));
  }

  private removeClasses(element: HTMLElement, classes: string[]) {
    classes.forEach((cls) => this.renderer.removeClass(element, cls));
  }

  private getArrowSVG(direction: 'left' | 'right'): string {
    const isLeft = direction === 'left';
    return `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        ${isLeft
        ? '<polyline points="15 18 9 12 15 6"></polyline>'
        : '<polyline points="9 18 15 12 9 6"></polyline>'
      }
      </svg>
    `;
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}