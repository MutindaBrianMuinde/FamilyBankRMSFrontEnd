import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewGlMaintenanceComponent } from './view-gl-maintenance.component';

describe('ViewGlMaintenanceComponent', () => {
  let component: ViewGlMaintenanceComponent;
  let fixture: ComponentFixture<ViewGlMaintenanceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewGlMaintenanceComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewGlMaintenanceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
