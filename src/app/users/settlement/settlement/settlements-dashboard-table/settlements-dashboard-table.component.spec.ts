import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SettlementsDashboardTableComponent } from './settlements-dashboard-table.component';

describe('SettlementsDashboardTableComponent', () => {
  let component: SettlementsDashboardTableComponent;
  let fixture: ComponentFixture<SettlementsDashboardTableComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SettlementsDashboardTableComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SettlementsDashboardTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
