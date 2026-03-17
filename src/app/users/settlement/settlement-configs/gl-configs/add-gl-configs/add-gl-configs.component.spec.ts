import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddGlConfigsComponent } from './add-gl-configs.component';

describe('AddGlConfigsComponent', () => {
  let component: AddGlConfigsComponent;
  let fixture: ComponentFixture<AddGlConfigsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddGlConfigsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddGlConfigsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
