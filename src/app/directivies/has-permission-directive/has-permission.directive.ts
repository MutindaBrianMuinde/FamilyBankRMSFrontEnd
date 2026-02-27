import { Directive, Input, OnChanges, OnInit, SimpleChanges, TemplateRef, ViewContainerRef } from '@angular/core';
import { AccessControlService } from 'src/app/data/services/_AccessControlService.service';

@Directive({
  selector: '[appHasPermission]',
  standalone: false,
})
export class HasPermissionDirective implements OnChanges  {

  //Example ['CREATE_SUBSIDIARY', 23]
   @Input('appHasPermission') permissionInput!: string | [string, any];

  constructor(
    private viewContainer: ViewContainerRef,
    private templateRef: TemplateRef<any>,
    private accessControlService: AccessControlService
  ) {}
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['permissionInput']) {
      this.updateView();
    }
  }

  private updateView(): void {
    const permission = Array.isArray(this.permissionInput)
      ? this.permissionInput[0]
      : this.permissionInput;

    const moduleId = Array.isArray(this.permissionInput)
      ? this.permissionInput[1]
      : undefined;

    console.log('Directive re-evaluated:', permission, moduleId);

    const hasAccess = moduleId
      ? this.accessControlService.canAccessResource(permission, moduleId)
      : this.accessControlService.canTakeAction([permission]);

    this.viewContainer.clear();
    if (hasAccess) {
      this.viewContainer.createEmbeddedView(this.templateRef);
    }
  }
}
