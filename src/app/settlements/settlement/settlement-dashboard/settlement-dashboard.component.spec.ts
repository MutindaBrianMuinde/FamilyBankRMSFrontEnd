import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SettlementDashboardComponent } from './settlement-dashboard.component';

describe('SettlementDashboardComponent', () => {
  let component: SettlementDashboardComponent;
  let fixture: ComponentFixture<SettlementDashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SettlementDashboardComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SettlementDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
