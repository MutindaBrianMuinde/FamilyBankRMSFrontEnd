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

  isWarning$!: Observable<boolean>;
  timeUntilLogout$!: Observable<number>;
  strokeDashoffset$!: Observable<number>;
  ringColor$!: Observable<string>;

  constructor(private inactivityService: Inactivity) {}

  ngOnInit(): void {
    this.isWarning$ = this.inactivityService.isWarning$;
    this.timeUntilLogout$ = this.inactivityService.timeUntilLogout$;

    this.strokeDashoffset$ = this.timeUntilLogout$.pipe(
      map(ms => this.CIRCUMFERENCE * (1 - ms / this.TOTAL_MS))
    );

    this.ringColor$ = this.timeUntilLogout$.pipe(
      map(ms => ms <= 10000 ? '#ef4444' : '#2a5caa')
    );
  }

}