import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewAccessPolicyProfileComponent } from './view-access-policy-profile.component';

describe('ViewAccessPolicyProfileComponent', () => {
  let component: ViewAccessPolicyProfileComponent;
  let fixture: ComponentFixture<ViewAccessPolicyProfileComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ViewAccessPolicyProfileComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewAccessPolicyProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
