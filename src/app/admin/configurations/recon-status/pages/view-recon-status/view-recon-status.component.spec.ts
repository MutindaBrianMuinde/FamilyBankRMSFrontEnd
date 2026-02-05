import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewReconStatusComponent } from './view-recon-status.component';

describe('ViewReconStatusComponent', () => {
  let component: ViewReconStatusComponent;
  let fixture: ComponentFixture<ViewReconStatusComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewReconStatusComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewReconStatusComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
