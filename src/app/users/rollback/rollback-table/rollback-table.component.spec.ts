import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RollbackTableComponent } from './rollback-table.component';

describe('RollbackTableComponent', () => {
  let component: RollbackTableComponent;
  let fixture: ComponentFixture<RollbackTableComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RollbackTableComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RollbackTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
