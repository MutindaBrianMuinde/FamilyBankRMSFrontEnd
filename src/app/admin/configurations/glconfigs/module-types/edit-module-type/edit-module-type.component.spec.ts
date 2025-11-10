import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditModuleTypeComponent } from './edit-module-type.component';

describe('EditModuleTypeComponent', () => {
  let component: EditModuleTypeComponent;
  let fixture: ComponentFixture<EditModuleTypeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditModuleTypeComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EditModuleTypeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
