import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

import { DateMismatchDialogComponent } from './date-mismatch-dialog.component';

describe('DateMismatchDialogComponent', () => {
  let component: DateMismatchDialogComponent;
  let fixture: ComponentFixture<DateMismatchDialogComponent>;
  let dialogRef: jasmine.SpyObj<MatDialogRef<DateMismatchDialogComponent, boolean>>;

  beforeEach(async () => {
    dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);

    await TestBed.configureTestingModule({
      imports: [DateMismatchDialogComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { message: 'Dates do not match.' } },
        { provide: MatDialogRef, useValue: dialogRef }
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DateMismatchDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should close as cancelled when investigating', () => {
    component.investigate();

    expect(dialogRef.close).toHaveBeenCalledWith(false);
  });

  it('should close as proceed when proceeding', () => {
    component.proceed();

    expect(dialogRef.close).toHaveBeenCalledWith(true);
  });

  it('should close without a decision after 30 seconds', fakeAsync(() => {
    tick(30000);

    expect(dialogRef.close).toHaveBeenCalledWith();
  }));
});
