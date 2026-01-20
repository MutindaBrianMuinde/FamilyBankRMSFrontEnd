import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddRollbackComponent } from './add-rollback.component';

describe('AddRollbackComponent', () => {
  let component: AddRollbackComponent;
  let fixture: ComponentFixture<AddRollbackComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddRollbackComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddRollbackComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
