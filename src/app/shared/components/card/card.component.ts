import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-card',
  imports: [],
  templateUrl: './card.component.html',
  styleUrl: './card.component.scss'
})
export class CardComponent {
  //Parse input into the component via the cardData Input 
  @Input() cardData: any = {
    title: 'Total Transactions',
    count: 11191,
    icon: 'accounts_icon.svg'
  }

  
}
