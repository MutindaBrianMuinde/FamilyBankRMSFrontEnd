import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MaintainSrcLocationComponent } from './maintain-src-location.component';

describe('MaintainSrcLocationComponent', () => {
  let component: MaintainSrcLocationComponent;
  let fixture: ComponentFixture<MaintainSrcLocationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MaintainSrcLocationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MaintainSrcLocationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
