import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewRateConfigsComponent } from './view-rate-configs.component';

describe('ViewRateConfigsComponent', () => {
  let component: ViewRateConfigsComponent;
  let fixture: ComponentFixture<ViewRateConfigsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewRateConfigsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewRateConfigsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
