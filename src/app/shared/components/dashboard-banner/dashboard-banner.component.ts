// import { CommonModule } from '@angular/common';
import { Component, computed, Input, OnInit, signal, Signal, WritableSignal } from '@angular/core';
import { filter, Subscription } from 'rxjs'; 
import { NavigationEnd, Router } from '@angular/router';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';
import { MatDialog } from '@angular/material/dialog';
import { SharedReconFilterComponent } from '../shared-recon-filter/shared-recon-filter.component';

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
  };

   private routerSubscription: Subscription;

  constructor(
    private tokenStorage: TokenStorageService,
    private router: Router,
    private dialog: MatDialog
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

  open(){
    this.dialog.open(SharedReconFilterComponent, {
      width: '600px',
      data: {
        enabledFilters: ['currency', 'telco', 'session'],
      }
    });
  }
  
}
