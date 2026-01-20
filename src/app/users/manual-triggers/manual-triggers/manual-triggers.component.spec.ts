import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ManualTriggersComponent } from './manual-triggers.component';

describe('ManualTriggersComponent', () => {
  let component: ManualTriggersComponent;
  let fixture: ComponentFixture<ManualTriggersComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ManualTriggersComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ManualTriggersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
