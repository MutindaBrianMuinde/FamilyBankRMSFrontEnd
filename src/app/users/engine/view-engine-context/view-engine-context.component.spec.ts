import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewEngineContextComponent } from './view-engine-context.component';

describe('ViewEngineContextComponent', () => {
  let component: ViewEngineContextComponent;
  let fixture: ComponentFixture<ViewEngineContextComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewEngineContextComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewEngineContextComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
