import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewTariffsComponent } from './view-tariffs.component';

describe('ViewTariffsComponent', () => {
  let component: ViewTariffsComponent;
  let fixture: ComponentFixture<ViewTariffsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewTariffsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewTariffsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
