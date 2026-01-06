import {
  AfterViewInit,
  Directive,
  Input,
  OnChanges,
  TemplateRef,
  ViewContainerRef,
} from "@angular/core";
import {TokenStorageService} from "../core/service/token-storage.service";
import {RolefilterService} from "../authservices/rolefilter.service";

@Directive({
    selector: "[roleFilter]",
    standalone: false
})
export class RoleFilterDirective implements AfterViewInit {
  @Input("roleFilter") roles: string[];

  constructor(
    private view: ViewContainerRef,
    private template: TemplateRef<any>,
    private roleFilterService: RolefilterService
  ) {
  }

  ngAfterViewInit() {
      if (this.roleFilterService.hasAllRoles(this.roles)) {
        this.view.createEmbeddedView(this.template);
      } else {
        this.view.clear();
      }

  }
}
