import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-card-input',
  standalone: false,
  templateUrl: './card-input.component.html',
  styleUrl: './card-input.component.scss'
})
export class CardInputComponent {
  @Input() cardData: {
    title: string;
    subTitle?: string;
    count: number;
    icon: string;
    key?: string;
  } | null = null;

  @Output() cardClick = new EventEmitter<string>();

  onClick() {
    if (this.cardData?.key) {
      this.cardClick.emit(this.cardData.key);
    }
  }
}
