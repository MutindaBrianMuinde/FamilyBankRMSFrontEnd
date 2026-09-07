import { Pipe, PipeTransform } from '@angular/core';
import { Notification, notificationLabel } from 'src/app/core/models/notification.model';

/**
 * Headline label for a notification, e.g. "POLICY UPDATE".
 * Pure pipe wrapper around `notificationLabel` so templates don't call a
 * component method every change-detection cycle.
 */
@Pipe({ name: 'notifLabel', standalone: false })
export class NotifLabelPipe implements PipeTransform {
  transform(n: Pick<Notification, 'actionType' | 'notificationType'> | null | undefined): string {
    return n ? notificationLabel(n) : '';
  }
}
