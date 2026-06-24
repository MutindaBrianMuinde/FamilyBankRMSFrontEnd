import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReconBranchProfileComponent } from './recon-branch-profile.component';

describe('ReconBranchProfileComponent', () => {
  let component: ReconBranchProfileComponent;
  let fixture: ComponentFixture<ReconBranchProfileComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ReconBranchProfileComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReconBranchProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
