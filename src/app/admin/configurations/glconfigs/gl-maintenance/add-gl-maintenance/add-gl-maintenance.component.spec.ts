import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddGlMaintenanceComponent } from './add-gl-maintenance.component';

describe('AddGlMaintenanceComponent', () => {
  let component: AddGlMaintenanceComponent;
  let fixture: ComponentFixture<AddGlMaintenanceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddGlMaintenanceComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddGlMaintenanceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
