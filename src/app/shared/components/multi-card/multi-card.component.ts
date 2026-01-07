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
    const bgColors = ['darkbluebgcolor', 'lightbluebgcolor'];
    return bgColors[index] || 'lightbluebgcolor';
  }

  getTextColorClass(index: number): string {
    const textColors = ['darkbluecolor', 'lightbluecolor'];
    return textColors[index] || 'lightbluecolor';
  }
}
