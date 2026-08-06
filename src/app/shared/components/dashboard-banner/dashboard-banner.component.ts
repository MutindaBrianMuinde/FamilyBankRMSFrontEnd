// import { CommonModule } from '@angular/common';
import { Component, computed, EventEmitter, Input, OnInit, Output, signal, Signal, WritableSignal } from '@angular/core';
import { filter, Subscription } from 'rxjs'; 
import { NavigationEnd, Router } from '@angular/router';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';

@Component({
  selector: 'app-dashboard-banner',
  templateUrl: './dashboard-banner.component.html',
  styleUrl: './dashboard-banner.component.scss',
  standalone: false,
})
export class DashboardBannerComponent {

  @Input() bannerConfig: any = {
    user: '',
    filter: '7 Days',
    displayRefreshButton: true,
    displayExportButton: true,
    displayGoToReconButton: true,
    goToReconRoute: '/users/reconciliation-dashboard',
  };

  @Input() isRefreshing = false;

   @Output() refreshClicked = new EventEmitter<void>();

  private routerSubscription: Subscription;

  constructor(
    private tokenStorage: TokenStorageService,
    private router: Router
  ) {}


  ngOnInit() {
    this.updateUserName();
    
    // Listen for route changes to refresh user data
    this.routerSubscription = this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => {
        this.updateUserName();
      });
  }

  goToRecon(): void {
    this.router.navigate([this.bannerConfig?.goToReconRoute || '/users/reconciliation-dashboard']);
  }

  private updateUserName() {
    const user = this.tokenStorage.getUser();
    if (user) {
      this.bannerConfig.user = `${user.firstName || ''} ${user.lastName || ''}`.trim();
    }
  }

  ngOnDestroy() {
    if (this.routerSubscription) {
      this.routerSubscription.unsubscribe();
    }
  }
  
}
