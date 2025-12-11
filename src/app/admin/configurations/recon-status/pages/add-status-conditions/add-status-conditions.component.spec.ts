import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddStatusConditionsComponent } from './add-status-conditions.component';

describe('AddStatusConditionsComponent', () => {
  let component: AddStatusConditionsComponent;
  let fixture: ComponentFixture<AddStatusConditionsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddStatusConditionsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddStatusConditionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
