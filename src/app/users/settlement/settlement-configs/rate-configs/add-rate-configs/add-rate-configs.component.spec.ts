import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddRateConfigsComponent } from './add-rate-configs.component';

describe('AddRateConfigsComponent', () => {
  let component: AddRateConfigsComponent;
  let fixture: ComponentFixture<AddRateConfigsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddRateConfigsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddRateConfigsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
