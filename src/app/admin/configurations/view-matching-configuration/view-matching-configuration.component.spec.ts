import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewMatchingConfigurationComponent } from './view-matching-configuration.component';

describe('ViewMatchingConfigurationComponent', () => {
  let component: ViewMatchingConfigurationComponent;
  let fixture: ComponentFixture<ViewMatchingConfigurationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ViewMatchingConfigurationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewMatchingConfigurationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
