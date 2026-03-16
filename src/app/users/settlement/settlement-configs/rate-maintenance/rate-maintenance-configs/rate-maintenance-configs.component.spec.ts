import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RateMaintenanceConfigsComponent } from './rate-maintenance-configs.component';

describe('RateMaintenanceConfigsComponent', () => {
  let component: RateMaintenanceConfigsComponent;
  let fixture: ComponentFixture<RateMaintenanceConfigsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RateMaintenanceConfigsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RateMaintenanceConfigsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
