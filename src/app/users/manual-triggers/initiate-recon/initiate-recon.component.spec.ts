import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InitiateReconComponent } from './initiate-recon.component';

describe('InitiateReconComponent', () => {
  let component: InitiateReconComponent;
  let fixture: ComponentFixture<InitiateReconComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [InitiateReconComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(InitiateReconComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
