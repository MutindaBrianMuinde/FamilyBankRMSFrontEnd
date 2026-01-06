import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DynamicTableHeadersComponent } from './dynamic-table-headers.component';

describe('DynamicTableHeadersComponent', () => {
  let component: DynamicTableHeadersComponent;
  let fixture: ComponentFixture<DynamicTableHeadersComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DynamicTableHeadersComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DynamicTableHeadersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
