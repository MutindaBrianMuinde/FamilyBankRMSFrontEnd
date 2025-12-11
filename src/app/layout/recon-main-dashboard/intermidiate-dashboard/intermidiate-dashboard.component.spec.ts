import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IntermidiateDashboardComponent } from './intermidiate-dashboard.component';

describe('IntermidiateDashboardComponent', () => {
  let component: IntermidiateDashboardComponent;
  let fixture: ComponentFixture<IntermidiateDashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IntermidiateDashboardComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(IntermidiateDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
