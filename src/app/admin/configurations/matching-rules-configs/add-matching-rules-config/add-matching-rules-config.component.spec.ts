import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddMatchingRulesConfigComponent } from './add-matching-rules-config.component';

describe('AddMatchingRulesConfigComponent', () => {
  let component: AddMatchingRulesConfigComponent;
  let fixture: ComponentFixture<AddMatchingRulesConfigComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddMatchingRulesConfigComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddMatchingRulesConfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
