import { Component, EventEmitter, Output, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Data } from '@angular/router';

@Component({
  selector: 'app-date-range-picker',
  standalone: false,
  templateUrl: './date-range-picker.component.html',
  styleUrl: './date-range-picker.component.scss'
})
export class DateRangePickerComponent {
  constructor(public dialogRef: MatDialogRef<DateRangePickerComponent>, @Inject(MAT_DIALOG_DATA) public data: any) { }

  @Output() dateRangeSelected = new EventEmitter<{ start: Date; end: Date }>();
  @Output() closed = new EventEmitter<void>();

  currentMonthLeft: Date = new Date();
  selectedMonthLeft: number = this.currentMonthLeft.getMonth();
  selectedYearLeft: number = this.currentMonthLeft.getFullYear();

  currentMonthRight: Date = new Date();
  selectedMonthRight: number = this.currentMonthRight.getMonth();
  selectedYearRight: number = this.currentMonthRight.getFullYear();

  showMonthYearPickerLeft = false;
  showMonthYearPickerRight = false;

  selectedStartDate: Date | null = null;
  selectedEndDate: Date | null = null;
  selectedDate: Date
  activeDuration: string = 'Last Month';
  // months
  months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  // years
  years = Array.from(
    { length: 10 },
    (_, i) => new Date().getFullYear() - 5 + i
  );
  // durations
  durations = [
    { label: 'Today', value: 'Today' },
    { label: 'Yesterday', value: 'Yesterday' },
    { label: 'Last 7 Days', value: 'Last 7 Days' },
    { label: 'Last 30 Days', value: 'Last 30 Days' },
    { label: 'This Month', value: 'This Month' },
    { label: 'Last Month', value: 'Last Month' },
    { label: 'Custom Range', value: 'Custom Range' },
  ];
  filteredDurations: any[] = []

  ngOnInit() {
    this.filterDurations();
  }

  filterDurations() {
    if (this.data && this.data.mode && this.data.mode === 'single-date') {
      this.filteredDurations = this.durations.slice(0, 2);
    } else {
      this.filteredDurations = [...this.durations];
    }

    if (this.data && this.data.initialDate) {
      this.applyInitialDate(this.data.initialDate, this.data.initialEndDate);
    } else {
      this.setTodayDuration();
    }
  }

  private parseDate(rawDate: string | Date): Date | null {
    const parsed = typeof rawDate === 'string' ? new Date(rawDate) : rawDate;
    return isNaN(parsed.getTime()) ? null : this.normalize(parsed);
  }

  // Opens the picker anchored on whatever date (or range) is already selected in the field it
  // belongs to, instead of always jumping to today. When there's a real range, both ends get
  // highlighted with the same in-between sweep as while actively picking, not just the start.
  private applyInitialDate(rawStart: string | Date, rawEnd?: string | Date) {
    const start = this.parseDate(rawStart);
    if (!start) {
      this.setTodayDuration();
      return;
    }

    const isSingleDate = this.data && this.data.mode === 'single-date';
    const end = rawEnd ? this.parseDate(rawEnd) : null;
    const isRealRange = !!end && end.getTime() !== start.getTime();

    this.selectedStartDate = start;
    this.selectedEndDate = isRealRange ? end : (isSingleDate ? start : null);
    this.activeDuration = 'Custom Range';

    this.currentMonthLeft = new Date(start.getFullYear(), start.getMonth(), 1);

    const rightAnchor = isRealRange
      && (end!.getFullYear() !== start.getFullYear() || end!.getMonth() !== start.getMonth())
      ? end!
      : new Date(start.getFullYear(), start.getMonth() + 1, 1);
    this.currentMonthRight = new Date(rightAnchor.getFullYear(), rightAnchor.getMonth(), 1);
  }
  // setLastMonthDuration
  setLastMonthDuration() {
    const today = new Date();
    const firstDayLastMonth = new Date(
      today.getFullYear(),
      today.getMonth() - 1,
      1
    );
    const lastDayLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);

    this.selectedStartDate = firstDayLastMonth;
    this.selectedEndDate = lastDayLastMonth;
    this.activeDuration = 'Last Month';

    // Set calendar views to show the selected range
    this.currentMonthLeft = new Date(firstDayLastMonth);
    this.currentMonthRight = new Date(
      firstDayLastMonth.getFullYear(),
      firstDayLastMonth.getMonth() + 1,
      1
    );
  }

  normalize(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

  
  //set Today's Duration
  setTodayDuration() {
    const today = this.normalize(new Date());

    this.selectedStartDate = today;
    this.selectedEndDate = today;
    this.activeDuration = 'Today';

    //set calendar view to show last month in the left and current month on the right
    this.currentMonthLeft = new Date(
      today.getFullYear(),
      today.getMonth() - 1,
      1
    );
    this.currentMonthRight = new Date(
      today.getFullYear(),
      today.getMonth(),
      1
    );
  }

  // selectDuration
  selectDuration(duration: string) {
    this.activeDuration = duration;
    const today = new Date();

    switch (duration) {
      case 'Today':
        this.selectedStartDate = today;
        this.selectedEndDate = today;
        break;
      case 'Yesterday':
        const yesterday = this.normalize(new Date());
        yesterday.setDate(yesterday.getDate() - 1);
        this.selectedStartDate = yesterday;
        this.selectedEndDate = yesterday;
        break;
      case 'Last 7 Days':
        const sevenDaysAgo = new Date(today);
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
        this.selectedStartDate = sevenDaysAgo;
        this.selectedEndDate = today;
        break;
      case 'Last 30 Days':
        const thirtyDaysAgo = new Date(today);
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
        this.selectedStartDate = thirtyDaysAgo;
        this.selectedEndDate = today;
        break;
      case 'This Month':
        const firstDayThisMonth = new Date(
          today.getFullYear(),
          today.getMonth(),
          1
        );
        this.selectedStartDate = firstDayThisMonth;
        this.selectedEndDate = today;
        break;
      case 'Last Month':
        this.setLastMonthDuration();
        return;
      case 'Custom Range':
        // Keep current selection
        break;
    }

    this.currentMonthLeft = this.selectedStartDate
      ? new Date(this.selectedStartDate)
      : new Date();
    this.currentMonthRight = this.selectedStartDate
      ? new Date(
        this.selectedStartDate.getFullYear(),
        this.selectedStartDate.getMonth() + 1,
        1
      )
      : new Date();
  }

  selectDate(day: number, monthDate: Date) {
     const selectedDate = this.normalize(
    new Date(monthDate.getFullYear(), monthDate.getMonth(), day)
  );

    if (
      !this.selectedStartDate ||
      (this.selectedStartDate && this.selectedEndDate)
    ) {
      this.selectedStartDate = selectedDate;
      this.selectedEndDate = null;
      this.activeDuration = 'Custom Range';
    } else if (selectedDate > this.selectedStartDate) {
      this.selectedEndDate = selectedDate;
      this.activeDuration = 'Custom Range';
    } else {
      this.selectedEndDate = this.selectedStartDate;
      this.selectedStartDate = selectedDate;
      this.activeDuration = 'Custom Range';
    }
  }

  dateDisplay(): string {

    //Single Date Display
    if (this.data && this.data.mode && this.data.mode === 'single-date') {
      if (this.selectedStartDate || this.selectedEndDate) {
        return this.formatDate(this.selectedStartDate || this.selectedEndDate)
      } else {
        return "--/--/----"
      }

    //Date Range Display
    } else {
      return `${this.formatDateDisplay(this.selectedStartDate)} - ${this.formatDateDisplay(this.selectedEndDate)}`;
    }
  }
  // getDaysInMonth
  getDaysInMonth(date: Date) {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  }
  // getFirstDayOfMonth
  getFirstDayOfMonth(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  }
  // createDate
  createDate(year: number, month: number): Date {
    return new Date(year, month);
  }

  // generateCalendarDays
  generateCalendarDays(date: Date): (number | null)[] {
    const daysInMonth = this.getDaysInMonth(date);
    const firstDay = this.getFirstDayOfMonth(date);
    const days: (number | null)[] = [];

    // Add empty slots for days before the first day of the month
    for (let i = 0; i < firstDay; i++) {
      days.push(null);
    }

    // Add days of the month
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }

    return days;
  }
  // isSelected
  isSelected(day: number, monthDate: Date): boolean {
    if (!this.selectedStartDate) return false;

    const currentDate = new Date(
      monthDate.getFullYear(),
      monthDate.getMonth(),
      day
    );

    if (!this.selectedEndDate) {
      return currentDate.getTime() === this.selectedStartDate.getTime();
    }

    return (
      currentDate >= this.selectedStartDate &&
      currentDate <= this.selectedEndDate
    );
  }
  // isInRange

  isInRange(day: number, monthDate: Date): boolean {
    if (!this.selectedStartDate || !this.selectedEndDate) return false;

    const currentDate = new Date(
      monthDate.getFullYear(),
      monthDate.getMonth(),
      day
    );
    return (
      currentDate > this.selectedStartDate && currentDate < this.selectedEndDate
    );
  }
  // navigateMonths
  navigateMonths(direction: number, calendarSide: 'left' | 'right') {
    const currentDate =
      calendarSide === 'left' ? this.currentMonthLeft : this.currentMonthRight;
    const newDate = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth() + direction,
      1
    );

    if (calendarSide === 'left') {
      this.currentMonthLeft = newDate;
      // Keep right calendar one month ahead
      this.currentMonthRight = new Date(
        newDate.getFullYear(),
        newDate.getMonth() + 1,
        1
      );
    } else {
      this.currentMonthRight = newDate;
    }
  }
  // selectMonthYear
  selectMonthYear(month: number, year: number, calendarSide: 'left' | 'right') {
    const newDate = new Date(year, month, 1);

    if (calendarSide === 'left') {
      this.selectedMonthLeft = month;
      this.selectedYearLeft = year;
      this.currentMonthLeft = newDate;
      this.currentMonthRight = new Date(year, month + 1, 1);
      this.showMonthYearPickerLeft = false;
    } else {
      this.selectedMonthRight = month;
      this.selectedYearRight = year;
      this.currentMonthRight = newDate;
      this.showMonthYearPickerRight = false;
    }
  }
  // formatDate
  formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0'); // Months are 0-based
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  formatDateDisplay(date?: Date | null): string {
    return date
      ? this.formatDate(date)
      : '--/--/----';
  }

  // applyDateRange
  applyDateRange() {
    //Date Range Selected
    if (this.selectedStartDate && this.selectedEndDate) {
      this.dialogRef.close({
        start: this.formatDate(this.selectedStartDate),
        end: this.formatDate(this.selectedEndDate),
      });
      return;
    }

    //Single Date Selected
    else if (this.selectedStartDate && this.selectedEndDate === null) {
      this.selectedDate = this.selectedStartDate
    } else if (this.selectedEndDate && this.selectedStartDate === null) {
      this.selectedDate = this.selectedEndDate
    }
    this.dialogRef.close({ date: this.formatDate(this.selectedDate) });
  }
  // close
  close() {
    this.dialogRef.close();
  }

}
