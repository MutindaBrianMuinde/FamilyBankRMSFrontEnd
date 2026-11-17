import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewReconSchedulerComponent } from './view-recon-scheduler.component';

describe('ViewReconSchedulerComponent', () => {
  let component: ViewReconSchedulerComponent;
  let fixture: ComponentFixture<ViewReconSchedulerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewReconSchedulerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewReconSchedulerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
