import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GlDetailsDialogComponent } from './gl-details-dialog.component';

describe('GlDetailsDialogComponent', () => {
  let component: GlDetailsDialogComponent;
  let fixture: ComponentFixture<GlDetailsDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GlDetailsDialogComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GlDetailsDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
