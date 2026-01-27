import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SharedReconFilterComponent } from './shared-recon-filter.component';

describe('SharedReconFilterComponent', () => {
  let component: SharedReconFilterComponent;
  let fixture: ComponentFixture<SharedReconFilterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SharedReconFilterComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SharedReconFilterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
