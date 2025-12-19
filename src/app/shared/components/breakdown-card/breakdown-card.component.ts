import { Component, Input } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-breakdown-card',
  standalone: false,
  templateUrl: './breakdown-card.component.html',
  styleUrl: './breakdown-card.component.scss'
})
export class BreakdownCardComponent {

  constructor(private router: Router){}
  
  @Input() cardData: any = {
    icon: 'file',
    title: 'Total Transactions',
    stats: [
      {
        label: 'Matched',
        value: 11191
      },
      {
        label: 'Exceptions',
        value: 11191
      },
      {
        label: 'Reversals',
        value: 11191
      }
    ],
    route: '/'
  }

  navigateToDetails(){
    this.router.navigate([this.cardData.route]);
  }
}
