import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MatchingRulesConfigListComponent } from './matching-rules-configs-list.component';

describe('MatchingRulesConfigsListComponent', () => {
  let component: MatchingRulesConfigListComponent;
  let fixture: ComponentFixture<MatchingRulesConfigListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MatchingRulesConfigListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MatchingRulesConfigListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
