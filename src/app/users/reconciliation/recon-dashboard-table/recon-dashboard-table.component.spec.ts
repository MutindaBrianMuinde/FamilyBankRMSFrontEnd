import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReconDashboardTableComponent } from './recon-dashboard-table.component';

describe('ReconDashboardTableComponent', () => {
  let component: ReconDashboardTableComponent;
  let fixture: ComponentFixture<ReconDashboardTableComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReconDashboardTableComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReconDashboardTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
