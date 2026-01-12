import { ComponentFixture, TestBed } from '@angular/core/testing';

import { B2cImtViewRecordsComponent } from './b2c-imt-view-records.component';

describe('B2cImtViewRecordsComponent', () => {
  let component: B2cImtViewRecordsComponent;
  let fixture: ComponentFixture<B2cImtViewRecordsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [B2cImtViewRecordsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(B2cImtViewRecordsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
