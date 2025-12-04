import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReconStatusComponent } from './recon-status.component';

describe('ReconStatusComponent', () => {
  let component: ReconStatusComponent;
  let fixture: ComponentFixture<ReconStatusComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReconStatusComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReconStatusComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
