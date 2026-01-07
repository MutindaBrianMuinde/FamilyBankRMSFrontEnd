import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AirtimeTableComponent } from './airtime-table.component';

describe('AirtimeTableComponent', () => {
  let component: AirtimeTableComponent;
  let fixture: ComponentFixture<AirtimeTableComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AirtimeTableComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AirtimeTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
