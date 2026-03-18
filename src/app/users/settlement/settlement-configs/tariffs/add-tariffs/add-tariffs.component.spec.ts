import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddTariffsComponent } from './add-tariffs.component';

describe('AddTariffsComponent', () => {
  let component: AddTariffsComponent;
  let fixture: ComponentFixture<AddTariffsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddTariffsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddTariffsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
