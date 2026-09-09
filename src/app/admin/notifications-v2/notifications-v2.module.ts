import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { SharedModule } from 'src/app/shared/shared.module';
import { NotificationsV2RoutingModule } from './notifications-v2-routing.module';

import { NotificationCenterComponent } from './pages/notification-center/notification-center.component';
import { NotificationSettingsPanelComponent } from './components/notification-settings-panel/notification-settings-panel.component';
import { NotificationEventInspectorComponent } from './components/notification-event-inspector/notification-event-inspector.component';

@NgModule({
  declarations: [
    NotificationCenterComponent,
    NotificationSettingsPanelComponent,
    NotificationEventInspectorComponent,
  ],
  imports: [
    CommonModule,
    FormsModule,
    SharedModule,
    NotificationsV2RoutingModule,
  ],
})
export class NotificationsV2Module {}
