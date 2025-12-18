import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewReconComponent } from './view-recon.component';

describe('ViewReconComponent', () => {
  let component: ViewReconComponent;
  let fixture: ComponentFixture<ViewReconComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ViewReconComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewReconComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
