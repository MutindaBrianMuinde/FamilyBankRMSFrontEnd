import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BreakdownCardComponent } from './breakdown-card.component';

describe('BreakdownCardComponent', () => {
  let component: BreakdownCardComponent;
  let fixture: ComponentFixture<BreakdownCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BreakdownCardComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BreakdownCardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
