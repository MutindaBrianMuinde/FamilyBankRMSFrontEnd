import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddMatchingConfigurationComponent } from './add-matching-configuration.component';

describe('AddMatchingConfigurationComponent', () => {
  let component: AddMatchingConfigurationComponent;
  let fixture: ComponentFixture<AddMatchingConfigurationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [AddMatchingConfigurationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddMatchingConfigurationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
