import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReconDashboardCardComponent } from './recon-dashboard-card.component';

describe('ReconDashboardCardComponent', () => {
  let component: ReconDashboardCardComponent;
  let fixture: ComponentFixture<ReconDashboardCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReconDashboardCardComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReconDashboardCardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
