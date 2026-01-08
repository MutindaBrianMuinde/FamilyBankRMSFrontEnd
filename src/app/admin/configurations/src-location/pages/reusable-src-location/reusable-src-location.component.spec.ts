import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReusableSrcLocationComponent } from './reusable-src-location.component';

describe('ReusableSrcLocationComponent', () => {
  let component: ReusableSrcLocationComponent;
  let fixture: ComponentFixture<ReusableSrcLocationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ReusableSrcLocationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReusableSrcLocationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
