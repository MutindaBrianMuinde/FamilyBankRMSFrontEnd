import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddReconSchedulerComponent } from './add-recon-scheduler.component';

describe('AddReconSchedulerComponent', () => {
  let component: AddReconSchedulerComponent;
  let fixture: ComponentFixture<AddReconSchedulerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddReconSchedulerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddReconSchedulerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
