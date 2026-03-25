import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VarianceProfileComponent } from './variance-profile.component';

describe('VarianceProfileComponent', () => {
  let component: VarianceProfileComponent;
  let fixture: ComponentFixture<VarianceProfileComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [VarianceProfileComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(VarianceProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
