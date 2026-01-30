import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HttumConfigTableComponent } from './httum-config-table.component';

describe('HttumConfigTableComponent', () => {
  let component: HttumConfigTableComponent;
  let fixture: ComponentFixture<HttumConfigTableComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HttumConfigTableComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HttumConfigTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
