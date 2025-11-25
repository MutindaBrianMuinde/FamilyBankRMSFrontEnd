import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddGfrConfigurationComponent } from './add-gfr-configuration.component';

describe('AddGfrConfigurationComponent', () => {
  let component: AddGfrConfigurationComponent;
  let fixture: ComponentFixture<AddGfrConfigurationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AddGfrConfigurationComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(AddGfrConfigurationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
