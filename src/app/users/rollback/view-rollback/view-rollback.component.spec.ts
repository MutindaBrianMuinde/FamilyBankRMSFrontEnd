import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewRollbackComponent } from './view-rollback.component';

describe('ViewRollbackComponent', () => {
  let component: ViewRollbackComponent;
  let fixture: ComponentFixture<ViewRollbackComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewRollbackComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ViewRollbackComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
