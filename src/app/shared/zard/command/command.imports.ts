import { ZardCommandDividerComponent } from '@/shared/zard/command/command-divider.component';
import { ZardCommandInputComponent } from '@/shared/zard/command/command-input.component';
import { ZardCommandListComponent } from '@/shared/zard/command/command-list.component';
import { ZardCommandOptionGroupComponent } from '@/shared/zard/command/command-option-group.component';
import { ZardCommandOptionComponent } from '@/shared/zard/command/command-option.component';
import { ZardCommandComponent } from '@/shared/zard/command/command.component';

export const ZardCommandImports = [
  ZardCommandComponent,
  ZardCommandInputComponent,
  ZardCommandListComponent,
  ZardCommandOptionComponent,
  ZardCommandOptionGroupComponent,
  ZardCommandDividerComponent,
] as const;
