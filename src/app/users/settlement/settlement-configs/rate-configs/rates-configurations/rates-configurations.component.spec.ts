import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RatesConfigurationsComponent } from './rates-configurations.component';

describe('RatesConfigurationsComponent', () => {
  let component: RatesConfigurationsComponent;
  let fixture: ComponentFixture<RatesConfigurationsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RatesConfigurationsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RatesConfigurationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
