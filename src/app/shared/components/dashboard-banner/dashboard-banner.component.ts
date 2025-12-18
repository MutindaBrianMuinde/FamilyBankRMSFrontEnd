import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-dashboard-banner',
  imports: [CommonModule],
  templateUrl: './dashboard-banner.component.html',
  styleUrl: './dashboard-banner.component.scss'
})
export class DashboardBannerComponent {

  @Input() bannerConfig: any = {
    user: 'Onese Gachogu Irungu',
    filter: '7 Days',
    displayRefreshButton: true,
    displayExportButton: true,
  }
}
