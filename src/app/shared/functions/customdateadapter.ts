import { Injectable, Inject, OnDestroy } from '@angular/core';
import { MatDateFormats, NativeDateAdapter } from '@angular/material/core';
import { MAT_DATE_LOCALE } from '@angular/material/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Injectable()
export class CustomDateAdapter extends NativeDateAdapter implements OnDestroy {
  private destroy$ = new Subject<void>();

  constructor(@Inject(MAT_DATE_LOCALE) private matDateLocale: string) {
    super(matDateLocale);

    // Listen for language changes
    if (typeof window !== 'undefined') {
      window.addEventListener('languageChange', (event: CustomEvent) => {
        this.setLocale(event.detail);
      });
    }
  }

  override getFirstDayOfWeek(): number {
    // French locale starts with Monday (1), English with Sunday (0)
    return this.locale === 'fr' ? 1 : 0;
  }

  override format(date: Date, displayFormat: Object): string {
    if (this.locale === 'fr') {
      return this.formatFrenchDate(date, displayFormat);
    }
    return super.format(date, displayFormat);
  }

  private formatFrenchDate(date: Date, displayFormat: Object): string {
    const day = date.getDate();
    const month = date.getMonth() + 1;
    const year = date.getFullYear();

    if (displayFormat === 'input') {
      return `${this._to2digit(day)}/${this._to2digit(month)}/${year}`;
    }

    // For other display formats, use the default behavior but with French month names
    if (displayFormat === 'monthYearLabel') {
      const monthNames = [
        'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
        'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
      ];
      return `${monthNames[date.getMonth()]} ${year}`;
    }

    return super.format(date, displayFormat);
  }

  override parse(value: any): Date | null {
    if (typeof value === 'string' && value.includes('/')) {
      const str = value.split('/');
      if (str.length === 3) {
        const day = Number(str[0]);
        const month = Number(str[1]) - 1;
        const year = Number(str[2]);
        return new Date(year, month, day);
      }
    }
    return super.parse(value);
  }

  private _to2digit(n: number): string {
    return ('00' + n).slice(-2);
  }

  override getMonthNames(style: 'long' | 'short' | 'narrow'): string[] {
    if (this.locale === 'fr') {
      return style === 'long' ? [
        'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
        'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
      ] : [
        'Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun',
        'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'
      ];
    }
    return super.getMonthNames(style);
  }

  override getDayOfWeekNames(style: 'long' | 'short' | 'narrow'): string[] {
    if (this.locale === 'fr') {
      return style === 'long' ? [
        'Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'
      ] : style === 'short' ? [
        'Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'
      ] : [
        'D', 'L', 'M', 'M', 'J', 'V', 'S'
      ];
    }
    return super.getDayOfWeekNames(style);
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}

export const APP_DATE_FORMATS: MatDateFormats = {
  parse: {
    dateInput: 'DD/MM/YYYY',
  },
  display: {
    dateInput: 'input',
    monthYearLabel: 'MMM YYYY',
    dateA11yLabel: 'LL',
    monthYearA11yLabel: 'MMMM YYYY',
  },
};