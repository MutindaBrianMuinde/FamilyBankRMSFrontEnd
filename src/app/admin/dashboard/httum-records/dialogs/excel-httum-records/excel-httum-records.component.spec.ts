import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ExcelHttumRecordsComponent } from './excel-httum-records.component';

describe('ExcelHttumRecordsComponent', () => {
  let component: ExcelHttumRecordsComponent;
  let fixture: ComponentFixture<ExcelHttumRecordsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExcelHttumRecordsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ExcelHttumRecordsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
