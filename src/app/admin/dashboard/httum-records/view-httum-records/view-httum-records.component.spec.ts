import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewHttumRecordsComponent } from './view-httum-records.component';

describe('ViewHttumRecordsComponent', () => {
  let component: ViewHttumRecordsComponent;
  let fixture: ComponentFixture<ViewHttumRecordsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewHttumRecordsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewHttumRecordsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
