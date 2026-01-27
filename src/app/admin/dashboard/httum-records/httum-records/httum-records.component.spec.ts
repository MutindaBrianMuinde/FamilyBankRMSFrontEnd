import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HttumRecordsComponent } from './httum-records.component';

describe('HttumRecordsComponent', () => {
  let component: HttumRecordsComponent;
  let fixture: ComponentFixture<HttumRecordsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HttumRecordsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HttumRecordsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
