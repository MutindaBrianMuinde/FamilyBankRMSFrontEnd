import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PreviewconfigDialogComponent } from './previewconfig-dialog.component';

describe('PreviewconfigDialogComponent', () => {
  let component: PreviewconfigDialogComponent;
  let fixture: ComponentFixture<PreviewconfigDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ PreviewconfigDialogComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(PreviewconfigDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
