import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MaintainGfrConfigurationComponent } from './maintain-gfr-configuration.component';

describe('MaintainGfrConfigurationComponent', () => {
  let component: MaintainGfrConfigurationComponent;
  let fixture: ComponentFixture<MaintainGfrConfigurationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ MaintainGfrConfigurationComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MaintainGfrConfigurationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
