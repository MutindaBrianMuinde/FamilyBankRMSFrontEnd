import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewReconBranchComponent } from './view-recon-branch.component';

describe('ViewReconBranchComponent', () => {
  let component: ViewReconBranchComponent;
  let fixture: ComponentFixture<ViewReconBranchComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ViewReconBranchComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewReconBranchComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
