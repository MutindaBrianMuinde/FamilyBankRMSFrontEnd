import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ManageAccessPolicyComponent } from './manage-access-policy.component';

describe('ManageAccessPolicyComponent', () => {
  let component: ManageAccessPolicyComponent;
  let fixture: ComponentFixture<ManageAccessPolicyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ManageAccessPolicyComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ManageAccessPolicyComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
