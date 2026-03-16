import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GlConfigurationsComponent } from './gl-configurations.component';

describe('GlConfigurationsComponent', () => {
  let component: GlConfigurationsComponent;
  let fixture: ComponentFixture<GlConfigurationsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GlConfigurationsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GlConfigurationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
