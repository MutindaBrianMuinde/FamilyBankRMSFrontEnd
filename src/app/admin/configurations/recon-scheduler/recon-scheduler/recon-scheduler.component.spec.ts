import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReconSchedulerComponent } from './recon-scheduler.component';

describe('ReconSchedulerComponent', () => {
  let component: ReconSchedulerComponent;
  let fixture: ComponentFixture<ReconSchedulerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReconSchedulerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReconSchedulerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
