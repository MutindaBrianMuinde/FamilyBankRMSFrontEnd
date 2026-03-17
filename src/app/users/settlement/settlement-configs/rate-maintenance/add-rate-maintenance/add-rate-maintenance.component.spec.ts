import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddRateMaintenanceComponent } from './add-rate-maintenance.component';

describe('AddRateMaintenanceComponent', () => {
  let component: AddRateMaintenanceComponent;
  let fixture: ComponentFixture<AddRateMaintenanceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddRateMaintenanceComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddRateMaintenanceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
