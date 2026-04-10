import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ParticipantConfigsComponent } from './participant-configs.component';

describe('ParticipantConfigsComponent', () => {
  let component: ParticipantConfigsComponent;
  let fixture: ComponentFixture<ParticipantConfigsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ParticipantConfigsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ParticipantConfigsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
