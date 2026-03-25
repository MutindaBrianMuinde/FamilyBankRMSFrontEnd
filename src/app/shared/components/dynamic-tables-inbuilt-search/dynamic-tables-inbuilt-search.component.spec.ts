import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DynamicTablesInbuiltSearchComponent } from './dynamic-tables-inbuilt-search.component';

describe('DynamicTablesInbuiltSearchComponent', () => {
  let component: DynamicTablesInbuiltSearchComponent;
  let fixture: ComponentFixture<DynamicTablesInbuiltSearchComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DynamicTablesInbuiltSearchComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DynamicTablesInbuiltSearchComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
