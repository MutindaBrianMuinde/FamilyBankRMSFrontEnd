import { trigger, state, style, transition, animate, keyframes } from '@angular/animations';
import { Component, OnInit } from '@angular/core';
import { TransferPointService } from 'src/app/shared/services/transfer-point.service';
import { getCookie } from '../recon-main-dashboard/globalFxn';

@Component({
    selector: 'app-landing',
    templateUrl: './landing.component.html',
    styleUrls: ['./landing.component.scss'],
    animations: [
        trigger('typewriterAnimation', [
            state('in', style({ opacity: 1 })),
            transition(':enter', [
                style({ opacity: 0 }),
                animate('1s', style({ opacity: 1 })),
                // Use keyframes to animate characters one by one
                animate('3s', keyframes([
                    style({ opacity: 0, offset: 0 }),
                    style({ opacity: 1, offset: 0.5 }),
                    style({ opacity: 1, offset: 1 }),
                ]))
            ])
        ])
    ],
    standalone: false
})
export class LandingComponent implements OnInit {

  hideReconTitle: boolean = false;
  subsidiary: any;
  displaySubsidiary: any; // New property to handle display name

  words = [
    "headquartered in Tatu City.",
    "the centre for digital banking!",
    "the home to financial Technology!",
  ];
  currentIndex = 0;
  currentWord = '';
  fontSize = '44px';

  constructor(
    private transforPointManService: TransferPointService,
  ) { }

  ngOnInit(): void {
    this.typeNextWord();
    
    // Fetching the subsidiary for dynamic display
    const getReceivedSubsidiary = () => {
      const cookieValue = getCookie('selected_Subsidiary');
      return JSON.parse(cookieValue) || null;
    };
    
    this.subsidiary = getReceivedSubsidiary();
    
    // Map DRC to BCDC for display purposes
    if (this.subsidiary === 'DRC') {
      this.displaySubsidiary = 'BCDC';
    } else {
      this.displaySubsidiary = this.subsidiary;
    }
    
    if (this.subsidiary == "Grouped Recon" || this.subsidiary == "AdminModule") {
      this.hideReconTitle = true;
    }
  }

  typeNextWord() {
    this.currentWord = '';
    const targetWord = this.words[this.currentIndex];
    let charIndex = 0;
    const typingInterval = setInterval(() => {
      this.currentWord += targetWord[charIndex];
      charIndex++;
      if (charIndex === targetWord.length) {
        clearInterval(typingInterval);
        setTimeout(() => {
          this.backspaceEffect(targetWord, typingInterval);
        }, 50); // Delay before starting the backspace effect
      }
    }, 100); // Adjust typing speed (milliseconds per character)
  }

  changeFontSize(newSize: string) {
    this.fontSize = newSize;
  }
  
  onTextClick() {
    // You can add any action you want when the text is clicked.
    // For example, change the font size or do something else.
    this.changeFontSize('30px'); // Increase the font size on click (you can customize this)
  }
  
  backspaceEffect(targetWord: string, typingInterval: any) {
    let charIndex = targetWord.length - 1;
    const backspaceInterval = setInterval(() => {
      this.currentWord = this.currentWord.slice(0, -1);
      charIndex--;
      if (charIndex < 0) {
        clearInterval(backspaceInterval);
        this.currentIndex = (this.currentIndex + 1) % this.words.length;
        setTimeout(() => {
          this.typeNextWord();
        }, 1000); // Delay before switching to the next word
      }
    }, 50); // Adjust backspacing speed (milliseconds per character)
  }
}
