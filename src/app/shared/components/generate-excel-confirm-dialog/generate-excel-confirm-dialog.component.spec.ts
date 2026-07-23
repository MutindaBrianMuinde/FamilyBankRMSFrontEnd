import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GenerateExcelConfirmDialogComponent } from './generate-excel-confirm-dialog.component';

describe('GenerateExcelConfirmDialogComponent', () => {
  let component: GenerateExcelConfirmDialogComponent;
  let fixture: ComponentFixture<GenerateExcelConfirmDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GenerateExcelConfirmDialogComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GenerateExcelConfirmDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
