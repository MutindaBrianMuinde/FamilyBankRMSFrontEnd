import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddHttumRecordsComponent } from './add-httum-records.component';

describe('AddHttumRecordsComponent', () => {
  let component: AddHttumRecordsComponent;
  let fixture: ComponentFixture<AddHttumRecordsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddHttumRecordsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddHttumRecordsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
