import { Component, OnInit } from '@angular/core';
import { Inactivity } from 'src/app/authservices/inactivity-service/inactivity';
import { Observable } from 'rxjs';

@Component({
  selector: 'app-idle-warning',
  standalone: false,
  templateUrl: './idle-warning.component.html',
  styleUrl: './idle-warning.component.scss',
})
export class IdleWarningComponent implements OnInit {

  isWarning$!: Observable<boolean>;
  timeUntilLogout$!: Observable<number>;

  constructor(private inactivityService: Inactivity) {}

  ngOnInit(): void {
    this.isWarning$ = this.inactivityService.isWarning$;
    this.timeUntilLogout$ = this.inactivityService.timeUntilLogout$;
  }

  extendSession(): void {
    this.inactivityService.extendSession();
  }

  logout(): void {
    this.inactivityService.performLogout();
  }
}