// import { CommonModule } from '@angular/common';
import { Component, computed, Input, signal, Signal, WritableSignal } from '@angular/core';

@Component({
  selector: 'app-dashboard-banner',
  templateUrl: './dashboard-banner.component.html',
  styleUrl: './dashboard-banner.component.scss',
  standalone: false,
})
export class DashboardBannerComponent {

  @Input() bannerConfig: any = {
    user: 'Onese Gachogu Irungu',
    filter: '7 Days',
    displayRefreshButton: true,
    displayExportButton: true,
  }
}
