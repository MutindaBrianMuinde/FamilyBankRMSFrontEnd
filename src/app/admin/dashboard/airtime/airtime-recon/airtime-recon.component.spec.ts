import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AirtimeReconComponent } from './airtime-recon.component';

describe('AirtimeReconComponent', () => {
  let component: AirtimeReconComponent;
  let fixture: ComponentFixture<AirtimeReconComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AirtimeReconComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AirtimeReconComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
