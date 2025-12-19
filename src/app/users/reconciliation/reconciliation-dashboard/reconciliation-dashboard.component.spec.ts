import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReconciliationDashboardComponent } from './reconciliation-dashboard.component';

describe('ReconciliationDashboardComponent', () => {
  let component: ReconciliationDashboardComponent;
  let fixture: ComponentFixture<ReconciliationDashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ReconciliationDashboardComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReconciliationDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
