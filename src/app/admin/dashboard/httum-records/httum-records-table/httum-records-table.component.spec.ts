import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HttumRecordsTableComponent } from './httum-records-table.component';

describe('HttumRecordsTableComponent', () => {
  let component: HttumRecordsTableComponent;
  let fixture: ComponentFixture<HttumRecordsTableComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HttumRecordsTableComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HttumRecordsTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
