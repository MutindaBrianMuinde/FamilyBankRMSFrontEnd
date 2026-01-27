import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HttumExcelComponent } from './httum-excel.component';

describe('HttumExcelComponent', () => {
  let component: HttumExcelComponent;
  let fixture: ComponentFixture<HttumExcelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HttumExcelComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HttumExcelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
