import { ZardInputOtpGroupComponent } from '@/shared/zard/input-otp/input-otp-group.component';
import { ZardInputOtpSeparatorComponent } from '@/shared/zard/input-otp/input-otp-separator.component';
import { ZardInputOtpSignalComponent } from '@/shared/zard/input-otp/input-otp-signal.component';
import { ZardInputOtpSlotComponent } from '@/shared/zard/input-otp/input-otp-slot.component';
import { ZardInputOtpComponent } from '@/shared/zard/input-otp/input-otp.component';

export const ZardInputOtpImports = [
  ZardInputOtpComponent,
  ZardInputOtpSignalComponent,
  ZardInputOtpGroupComponent,
  ZardInputOtpSlotComponent,
  ZardInputOtpSeparatorComponent,
] as const;
