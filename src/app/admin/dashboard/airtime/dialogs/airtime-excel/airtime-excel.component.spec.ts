import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AirtimeExcelComponent } from './airtime-excel.component';

describe('AirtimeExcelComponent', () => {
  let component: AirtimeExcelComponent;
  let fixture: ComponentFixture<AirtimeExcelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AirtimeExcelComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AirtimeExcelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
