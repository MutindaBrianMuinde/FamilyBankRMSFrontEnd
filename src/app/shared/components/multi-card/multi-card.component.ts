import { Component, Input } from '@angular/core';
import { AnalyticsItem } from 'src/app/core/models/analytics.model';

@Component({
  selector: 'app-multi-card',
  standalone: false,
  templateUrl: './multi-card.component.html',
  styleUrl: './multi-card.component.scss'
})
export class MultiCardComponent {
  @Input() cardData!: AnalyticsItem[];

  ngOnInit(): void {
    console.log('MultiCardComponent initialized with data:', this.cardData);
  }

  getBgColorClass(index: number): string {
    const bgColors = ['bluebgcolor', 'orangebgcolor', 'redbgcolor'];
    return bgColors[index] || '';
  }

  getTextColorClass(index: number): string {
    const textColors = ['bluecolor', 'orangecolor', 'redcolor'];
    return textColors[index] || '';
  }
}
