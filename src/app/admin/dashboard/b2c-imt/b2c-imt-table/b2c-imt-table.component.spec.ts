import { ComponentFixture, TestBed } from '@angular/core/testing';

import { B2cImtTableComponent } from './b2c-imt-table.component';

describe('B2cImtTableComponent', () => {
  let component: B2cImtTableComponent;
  let fixture: ComponentFixture<B2cImtTableComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [B2cImtTableComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(B2cImtTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
