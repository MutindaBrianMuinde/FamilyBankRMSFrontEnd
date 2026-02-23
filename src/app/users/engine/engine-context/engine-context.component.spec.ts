import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EngineContextComponent } from './engine-context.component';

describe('EngineContextComponent', () => {
  let component: EngineContextComponent;
  let fixture: ComponentFixture<EngineContextComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EngineContextComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EngineContextComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
