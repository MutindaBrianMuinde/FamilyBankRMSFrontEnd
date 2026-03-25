import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SettlementProfileComponent } from './settlement-profile.component';

describe('SettlementProfileComponent', () => {
  let component: SettlementProfileComponent;
  let fixture: ComponentFixture<SettlementProfileComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SettlementProfileComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SettlementProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
