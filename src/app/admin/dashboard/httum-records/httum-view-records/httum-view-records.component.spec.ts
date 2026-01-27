import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HttumViewRecordsComponent } from './httum-view-records.component';

describe('HttumViewRecordsComponent', () => {
  let component: HttumViewRecordsComponent;
  let fixture: ComponentFixture<HttumViewRecordsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HttumViewRecordsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HttumViewRecordsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
