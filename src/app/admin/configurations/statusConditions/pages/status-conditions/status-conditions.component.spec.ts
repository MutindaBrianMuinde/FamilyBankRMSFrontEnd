import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StatusConditionsComponent } from './status-conditions.component';

describe('StatusConditionsComponent', () => {
  let component: StatusConditionsComponent;
  let fixture: ComponentFixture<StatusConditionsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusConditionsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StatusConditionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
