import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewModuleTypesComponent } from './view-module-types.component';

describe('ViewModuleTypesComponent', () => {
  let component: ViewModuleTypesComponent;
  let fixture: ComponentFixture<ViewModuleTypesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewModuleTypesComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewModuleTypesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
