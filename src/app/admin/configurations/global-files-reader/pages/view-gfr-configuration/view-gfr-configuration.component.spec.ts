import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewGfrConfigurationComponent } from './view-gfr-configuration.component';

describe('ViewGfrConfigurationComponent', () => {
  let component: ViewGfrConfigurationComponent;
  let fixture: ComponentFixture<ViewGfrConfigurationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewGfrConfigurationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewGfrConfigurationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
