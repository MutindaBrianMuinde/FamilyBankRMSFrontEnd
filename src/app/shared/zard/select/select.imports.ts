import {
  ZardSelectGroupComponent,
  ZardSelectLabelComponent,
  ZardSelectSeparatorComponent,
} from '@/shared/zard/select/select-group.component';
import { ZardSelectItemComponent } from '@/shared/zard/select/select-item.component';
import { ZardSelectComponent } from '@/shared/zard/select/select.component';

export const ZardSelectImports = [
  ZardSelectComponent,
  ZardSelectGroupComponent,
  ZardSelectItemComponent,
  ZardSelectLabelComponent,
  ZardSelectSeparatorComponent,
] as const;
