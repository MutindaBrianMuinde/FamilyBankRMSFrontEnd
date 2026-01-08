import { ComponentFixture, TestBed } from '@angular/core/testing';

import { B2cExcelComponent } from './b2c-excel.component';

describe('B2cExcelComponent', () => {
  let component: B2cExcelComponent;
  let fixture: ComponentFixture<B2cExcelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [B2cExcelComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(B2cExcelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
