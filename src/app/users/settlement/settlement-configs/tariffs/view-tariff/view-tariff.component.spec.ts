import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewTariffComponent } from './view-tariff.component';

describe('ViewTariffComponent', () => {
  let component: ViewTariffComponent;
  let fixture: ComponentFixture<ViewTariffComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ViewTariffComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewTariffComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
