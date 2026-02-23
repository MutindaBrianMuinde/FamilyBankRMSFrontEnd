import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddEngineContextComponent } from './add-engine-context.component';

describe('AddEngineContextComponent', () => {
  let component: AddEngineContextComponent;
  let fixture: ComponentFixture<AddEngineContextComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddEngineContextComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddEngineContextComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
