import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewRateMaintenanceComponent } from './view-rate-maintenance.component';

describe('ViewRateMaintenanceComponent', () => {
  let component: ViewRateMaintenanceComponent;
  let fixture: ComponentFixture<ViewRateMaintenanceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewRateMaintenanceComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewRateMaintenanceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
