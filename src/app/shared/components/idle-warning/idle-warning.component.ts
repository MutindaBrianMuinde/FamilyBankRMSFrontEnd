import { Component, OnInit } from '@angular/core';
import { Inactivity } from 'src/app/authservices/inactivity-service/inactivity';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Component({
  selector: 'app-idle-warning',
  standalone: false,
  templateUrl: './idle-warning.component.html',
  styleUrl: './idle-warning.component.scss',
})
export class IdleWarningComponent implements OnInit {

  readonly CIRCUMFERENCE = 2 * Math.PI * 44; // r=44 → ≈276.46
  private readonly TOTAL_MS = 60000;

  private readonly URGENT_THRESHOLD_MS = 15000;

  isWarning$!: Observable<boolean>;
  timeUntilLogout$!: Observable<number>;
  strokeDashoffset$!: Observable<number>;
  ringColor$!: Observable<string>;
  secondsColor$!: Observable<string>;
  iconSrc$!: Observable<string>;

  constructor(private inactivityService: Inactivity) {}

  ngOnInit(): void {
    this.isWarning$ = this.inactivityService.isWarning$;
    this.timeUntilLogout$ = this.inactivityService.timeUntilLogout$;

    // Negative offset makes the gap grow clockwise from 12 o'clock
    this.strokeDashoffset$ = this.timeUntilLogout$.pipe(
      map(ms => -(this.CIRCUMFERENCE * (1 - ms / this.TOTAL_MS)))
    );

    this.ringColor$ = this.timeUntilLogout$.pipe(
      map(ms => ms <= this.URGENT_THRESHOLD_MS ? '#ef4444' : '#2a5caa')
    );

    this.secondsColor$ = this.timeUntilLogout$.pipe(
      map(ms => ms <= this.URGENT_THRESHOLD_MS ? '#ef4444' : '#9ca3af')
    );

    this.iconSrc$ = this.timeUntilLogout$.pipe(
      map(ms => ms <= this.URGENT_THRESHOLD_MS
        ? 'assets/images/clock_red.png'
        : 'assets/images/clock_blue.png')
    );
  }

}