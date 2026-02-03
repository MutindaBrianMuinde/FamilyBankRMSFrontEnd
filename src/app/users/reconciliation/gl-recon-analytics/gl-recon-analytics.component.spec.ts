import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GlReconAnalyticsComponent } from './gl-recon-analytics.component';

describe('GlReconAnalyticsComponent', () => {
  let component: GlReconAnalyticsComponent;
  let fixture: ComponentFixture<GlReconAnalyticsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [GlReconAnalyticsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GlReconAnalyticsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
