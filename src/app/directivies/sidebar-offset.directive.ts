import { Directive, ElementRef, OnInit, OnDestroy, Renderer2 } from '@angular/core';
import { Subscription } from 'rxjs';
import { SidebarStateService } from 'src/app/core/service/sidebar-state.service';

@Directive({
  selector: '[appSidebarOffset]',
  standalone: false,
})
export class SidebarOffsetDirective implements OnInit, OnDestroy {
  private sub!: Subscription;

  constructor(
    private el: ElementRef<HTMLElement>,
    private renderer: Renderer2,
    private sidebarState: SidebarStateService,
  ) { }

  ngOnInit(): void {
    this.sub = this.sidebarState.sidebarWidth$.subscribe(width => {
      // margin-left shifts the element away from the fixed sidebar
      this.renderer.setStyle(this.el.nativeElement, 'margin-left', width);
      this.renderer.setStyle(this.el.nativeElement, 'transition', 'margin-left 0.3s ease');
      // Remove any residual padding-left that might have been set previously
      this.renderer.removeStyle(this.el.nativeElement, 'padding-left');
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}
