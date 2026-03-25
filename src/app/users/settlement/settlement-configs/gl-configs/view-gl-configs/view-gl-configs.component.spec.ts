import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewGlConfigsComponent } from './view-gl-configs.component';

describe('ViewGlConfigsComponent', () => {
  let component: ViewGlConfigsComponent;
  let fixture: ComponentFixture<ViewGlConfigsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewGlConfigsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewGlConfigsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
