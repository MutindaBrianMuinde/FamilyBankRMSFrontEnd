import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SettlementDashboardTableComponent } from './settlement-dashboard-table.component';

describe('SettlementDashboardTableComponent', () => {
  let component: SettlementDashboardTableComponent;
  let fixture: ComponentFixture<SettlementDashboardTableComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SettlementDashboardTableComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SettlementDashboardTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
