import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GlMaintenanceComponent } from './gl-maintenance.component';

describe('GlMaintenanceComponent', () => {
  let component: GlMaintenanceComponent;
  let fixture: ComponentFixture<GlMaintenanceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GlMaintenanceComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GlMaintenanceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
