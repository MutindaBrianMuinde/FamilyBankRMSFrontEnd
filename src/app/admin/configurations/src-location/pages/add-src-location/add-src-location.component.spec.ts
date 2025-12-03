import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddSrcLocationComponent } from './add-src-location.component';

describe('AddSrcLocationComponent', () => {
  let component: AddSrcLocationComponent;
  let fixture: ComponentFixture<AddSrcLocationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddSrcLocationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddSrcLocationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
