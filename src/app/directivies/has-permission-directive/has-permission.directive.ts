import { Directive, Input, OnChanges, OnDestroy, OnInit, SimpleChanges, TemplateRef, ViewContainerRef } from '@angular/core';
import { AccessControlService } from 'src/app/data/services/_AccessControlService.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { Subscription } from 'rxjs';

@Directive({
  selector: '[appHasPermission]',
  standalone: false,
})
export class HasPermissionDirective implements OnChanges, OnInit, OnDestroy {

  @Input('appHasPermission') permissionInput!: string | [string, any] | string[];
  @Input('appHasPermissionWarnUser') warnUser: boolean = false;

  private accessSub?: Subscription;
  private lastState: 'granted' | 'warn' | 'hidden' | null = null;
  private currentEl?: HTMLElement | null;
  private warnBadgeEl?: HTMLElement | null;

  constructor(
    private viewContainer: ViewContainerRef,
    private templateRef: TemplateRef<any>,
    private accessControlService: AccessControlService,
    private snackbarService: NotificationToastService
  ) { }

  ngOnInit(): void {
    this.accessSub = this.accessControlService.accessChanged$.subscribe(() => {
      this.updateView();
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['permissionInput'] || changes['warnUser']) {
      this.updateView();
    }
  }

  ngOnDestroy(): void {
    this.accessSub?.unsubscribe();
  }

  private formatPermissionName(permission: string): string {
    // 'VIEW_MODULE_TYPE' → 'View Module Type'
    return permission
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  }

  private updateView(): void {
    // No permission requested → always visible (passthrough).
    const passthrough = !this.permissionInput
      || (Array.isArray(this.permissionInput) && !this.permissionInput[0]);

    const inputValues = Array.isArray(this.permissionInput) ? this.permissionInput : [];
    const isPermissionList = inputValues.length > 0
      && (inputValues.length === 1 || typeof inputValues[1] === 'string');
    const permission = Array.isArray(this.permissionInput)
      ? this.permissionInput[0]
      : this.permissionInput;

    const moduleId = Array.isArray(this.permissionInput) && !isPermissionList
      ? this.permissionInput[1]
      : undefined;

    const hasAccess = passthrough
      ? true
      : isPermissionList
        ? this.accessControlService.canTakeAction(inputValues as string[])
      : moduleId
        ? this.accessControlService.canAccessResource(permission, moduleId)
        : this.accessControlService.canTakeAction([permission]);

    const nextState: 'granted' | 'warn' | 'hidden' =
      hasAccess ? 'granted' : (this.warnUser ? 'warn' : 'hidden');

    // Access re-evaluated but the outcome is unchanged — don't tear down the DOM
    // or replay animations on every accessChanged$ tick.
    if (nextState === this.lastState) return;

    const isFirstRender = this.lastState === null;
    this.lastState = nextState;

    const build = () => this.renderState(nextState, permission);

    // Gracefully fade the current content out before swapping it (revoke/change).
    if (!isFirstRender && this.currentEl) {
      this.animateOut(this.currentEl, () => {
        this.cleanup();
        build();
      });
    } else {
      this.cleanup();
      build();
    }
  }

  private renderState(state: 'granted' | 'warn' | 'hidden', permission: string): void {
    if (state === 'hidden') {
      this.currentEl = null;
      return;
    }

    const view = this.viewContainer.createEmbeddedView(this.templateRef);
    const rootNode = view.rootNodes[0] as HTMLElement;
    this.currentEl = rootNode;

    if (state === 'warn') {
      this.decorateWarn(rootNode, permission);
    }

    this.animateIn(rootNode);
  }

  private decorateWarn(rootNode: HTMLElement, permission: string): void {
    // Disable all interactive elements
    rootNode.querySelectorAll('input, select, mat-select, button, textarea')
      .forEach(el => el.setAttribute('disabled', 'true'));
    rootNode.style.opacity = '0.6';
    rootNode.style.pointerEvents = 'none';

    // Build 403 pill
    const pillNode = document.createElement('span');
    pillNode.textContent = '403';
    pillNode.className = 'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-600  w-fit';

    // Build message
    const message = `You do not have access to ${this.formatPermissionName(permission)}`;
    const messageNode = document.createElement('p');
    messageNode.textContent = message;
    messageNode.className = 'my-auto text-xs text-red-500';

    // Wrap both in a container — tracked so cleanup() can remove it (it lives
    // as a sibling of the view, so viewContainer.clear() won't).
    const container = document.createElement('div');
    container.className = 'flex flex-row items-center gap-2 mt-1';
    container.appendChild(pillNode);
    container.appendChild(messageNode);

    rootNode.insertAdjacentElement('afterend', container);
    this.warnBadgeEl = container;

    this.snackbarService.alertError(`You do not have access to ${this.formatPermissionName(permission)}`);
  }

  private cleanup(): void {
    this.warnBadgeEl?.remove();
    this.warnBadgeEl = null;
    this.viewContainer.clear();
    this.currentEl = null;
  }

  private animateOut(el: HTMLElement, done: () => void): void {
    if (!el?.animate) { done(); return; }
    const anim = el.animate([
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'translateY(-8px)' }
    ], { duration: 300, easing: 'ease' });
    anim.onfinish = done;
    anim.oncancel = done;
  }

  private animateIn(el: HTMLElement): void {
    if (!el?.animate) return; 

    el.animate([
      { opacity: 0, transform: 'translateY(-8px)' },
      { opacity: 1, transform: 'none' }
    ], {
      duration: 300,
      easing: 'ease'
    });
  }
}
