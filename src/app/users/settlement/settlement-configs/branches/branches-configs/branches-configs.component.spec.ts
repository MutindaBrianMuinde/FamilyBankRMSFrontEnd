import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BranchesConfigsComponent } from './branches-configs.component';

describe('BranchesConfigsComponent', () => {
  let component: BranchesConfigsComponent;
  let fixture: ComponentFixture<BranchesConfigsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BranchesConfigsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BranchesConfigsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
