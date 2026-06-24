import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ManageReconBranchComponent } from './manage-recon-branch.component';

describe('ManageReconBranchComponent', () => {
  let component: ManageReconBranchComponent;
  let fixture: ComponentFixture<ManageReconBranchComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ManageReconBranchComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ManageReconBranchComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
