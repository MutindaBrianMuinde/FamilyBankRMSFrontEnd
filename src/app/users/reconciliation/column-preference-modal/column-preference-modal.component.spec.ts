import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ColumnPreferenceModalComponent } from './column-preference-modal.component';

describe('ColumnPreferenceModalComponent', () => {
  let component: ColumnPreferenceModalComponent;
  let fixture: ComponentFixture<ColumnPreferenceModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ColumnPreferenceModalComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ColumnPreferenceModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
