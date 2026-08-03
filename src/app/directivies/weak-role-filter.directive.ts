import {Directive, Input, TemplateRef, ViewContainerRef} from '@angular/core';
import {RolefilterService} from "../authservices/rolefilter.service";

@Directive({
    selector: '[weakRoleFilter]',
    standalone: false
})
export class WeakRoleFilterDirective {
    @Input("weakRoleFilter") roles: string[];

    constructor(
        private view: ViewContainerRef,
        private template: TemplateRef<any>,
        private roleFilterService: RolefilterService
    ) {
    }

    ngAfterViewInit() {
        if (this.roleFilterService.hasAtleastOneRole(this.roles)) {
            this.view.createEmbeddedView(this.template);
        } else {
            this.view.clear();
        }

    }
}
