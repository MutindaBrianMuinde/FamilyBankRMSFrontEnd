import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ManualMatchingMakerCheckerComponent } from './manual-matching-maker-checker.component';

describe('ManualMatchingMakerCheckerComponent', () => {
  let component: ManualMatchingMakerCheckerComponent;
  let fixture: ComponentFixture<ManualMatchingMakerCheckerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ManualMatchingMakerCheckerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ManualMatchingMakerCheckerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
