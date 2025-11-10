import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddModuleTypesComponent } from './add-module-types.component';

describe('AddModuleTypesComponent', () => {
  let component: AddModuleTypesComponent;
  let fixture: ComponentFixture<AddModuleTypesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddModuleTypesComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddModuleTypesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
