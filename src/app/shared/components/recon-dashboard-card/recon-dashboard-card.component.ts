import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-recon-dashboard-card',
  imports: [],
  templateUrl: './recon-dashboard-card.component.html',
  styleUrl: './recon-dashboard-card.component.sass'
})
export class ReconDashboardCardComponent {
  //Parse input into the component via the cardData Input 
  @Input() cardData: any = {
    title: 'Total Transactions',
    subTitle: 'Generate All Records Excel',
    count: 11191,
    icon: 'accounts_icon.svg'
  }
}
