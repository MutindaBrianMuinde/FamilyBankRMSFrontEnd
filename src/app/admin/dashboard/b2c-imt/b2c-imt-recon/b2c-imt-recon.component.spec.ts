import { ComponentFixture, TestBed } from '@angular/core/testing';

import { B2cImtReconComponent } from './b2c-imt-recon.component';

describe('B2cImtReconComponent', () => {
  let component: B2cImtReconComponent;
  let fixture: ComponentFixture<B2cImtReconComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [B2cImtReconComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(B2cImtReconComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
