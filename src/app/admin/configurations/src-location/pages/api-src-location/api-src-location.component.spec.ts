import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ApiSrcLocationComponent } from './api-src-location.component';

describe('ApiSrcLocationComponent', () => {
  let component: ApiSrcLocationComponent;
  let fixture: ComponentFixture<ApiSrcLocationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ApiSrcLocationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ApiSrcLocationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
