import { Pipe, PipeTransform } from '@angular/core';
import { Notification } from 'src/app/core/models/notification.model';

@Pipe({ name: 'notifUnread', standalone: false })
export class NotifUnreadPipe implements PipeTransform {
  transform(notifications: Notification[]): Notification[] {
    return notifications.filter(n => !n.readByThisUser);
  }
}
