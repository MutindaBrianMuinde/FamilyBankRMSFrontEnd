import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TariffsConfigurationsComponent } from './tariffs-configurations.component';

describe('TariffsConfigurationsComponent', () => {
  let component: TariffsConfigurationsComponent;
  let fixture: ComponentFixture<TariffsConfigurationsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TariffsConfigurationsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TariffsConfigurationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
