import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewAccessPoliciesComponent } from './view-access-policies.component';

describe('ViewAccessPoliciesComponent', () => {
  let component: ViewAccessPoliciesComponent;
  let fixture: ComponentFixture<ViewAccessPoliciesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ViewAccessPoliciesComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewAccessPoliciesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
