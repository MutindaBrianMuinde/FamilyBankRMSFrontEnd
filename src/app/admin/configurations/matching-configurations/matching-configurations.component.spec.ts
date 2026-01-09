import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MatchingConfigurationsComponent } from './matching-configurations.component';

describe('MatchingConfigurationsComponent', () => {
  let component: MatchingConfigurationsComponent;
  let fixture: ComponentFixture<MatchingConfigurationsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MatchingConfigurationsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MatchingConfigurationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
