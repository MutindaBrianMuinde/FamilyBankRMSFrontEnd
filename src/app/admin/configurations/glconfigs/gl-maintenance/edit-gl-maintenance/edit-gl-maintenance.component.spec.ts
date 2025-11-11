import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditGlMaintenanceComponent } from './edit-gl-maintenance.component';

describe('EditGlMaintenanceComponent', () => {
  let component: EditGlMaintenanceComponent;
  let fixture: ComponentFixture<EditGlMaintenanceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditGlMaintenanceComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EditGlMaintenanceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
